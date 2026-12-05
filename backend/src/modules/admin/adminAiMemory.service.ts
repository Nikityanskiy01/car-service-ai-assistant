import prisma from '../../lib/prisma.js';
import { getEnv } from '../../config/env.js';
import { backfillConsultationCases } from '../../services/caseMemoryIndexer.service.js';
import { getRelevantCasesLexical } from '../../services/caseMemory.service.js';
import { buildCaseMemoryDocument } from '../../services/caseMemoryIndexer.service.js';
import { cosineSimilarity, toFloatVector } from '../../lib/vectorMath.js';
import { createEmbedding } from '../../services/embeddingService.js';
import { detectSymptomCategory } from '../../services/symptomClassifier.js';
import { isPgvectorAvailable, searchEmbeddingNeighbors } from '../../lib/pgvector.js';

export async function getCaseMemoryStats() {
  const env = getEnv();
  const [indexed, completed, eligibleForIndexingSessions, lastRow] = await Promise.all([
    prisma.consultationCaseEmbedding.count(),
    prisma.consultationSession.count({ where: { status: 'COMPLETED' } }),
    prisma.consultationSession.count({
      where: {
        status: 'COMPLETED',
        extracted: {
          is: {
            symptoms: { not: '' },
          },
        },
      },
    }),
    prisma.consultationCaseEmbedding.findFirst({
      orderBy: { updatedAt: 'desc' },
      select: { updatedAt: true },
    }),
  ]);

  const eligibleCoveragePercent = eligibleForIndexingSessions
    ? Math.round((indexed / eligibleForIndexingSessions) * 100)
    : 0;

  return {
    indexedSessions: indexed,
    completedSessions: completed,
    eligibleForIndexingSessions,
    coveragePercent: completed ? Math.round((indexed / completed) * 100) : 0,
    eligibleCoveragePercent,
    semanticEnabled: Boolean(env.CASE_MEMORY_SEMANTIC_ENABLED),
    lexicalFallback: Boolean(env.CASE_MEMORY_LEXICAL_FALLBACK),
    embeddingModel: env.LLM_EMBEDDING_MODEL || null,
    topK: env.CASE_MEMORY_TOP_K,
    maxScan: env.CASE_MEMORY_MAX_SCAN,
    pgvectorEnabled: Boolean(env.CASE_MEMORY_PGVECTOR_ENABLED),
    pgvectorAvailable: await isPgvectorAvailable(),
    lastIndexedAt: lastRow?.updatedAt?.toISOString() || null,
  };
}

/**
 * Admin semantic search with scores for UI.
 * @param input
 */
export async function searchCaseMemory(input: any) {
  const limit = Math.min(Math.max(Number(input.limit) || 5, 1), 20);
  const data = {
    symptoms: input.symptoms || '',
    car_make: input.make || null,
    car_model: input.model || null,
    conditions: input.conditions || null,
  };

  const document = buildCaseMemoryDocument(data);
  const env = getEnv();
  const results = [];

  if (env.CASE_MEMORY_SEMANTIC_ENABLED && document.trim()) {
    try {
      const queryVec = await createEmbedding(document);
      if (queryVec.length) {
        const wantedCategory = detectSymptomCategory(String(data.symptoms || ''));
        let scored = [];
        if (env.CASE_MEMORY_PGVECTOR_ENABLED) {
          scored = await searchEmbeddingNeighbors(queryVec, { wantedCategory, limit });
        }
        if (!scored.length) {
          const rows = await prisma.consultationCaseEmbedding.findMany({
            orderBy: { updatedAt: 'desc' },
            take: Math.max(8, Number(env.CASE_MEMORY_MAX_SCAN) || 80),
            select: {
              make: true,
              model: true,
              symptomCategory: true,
              topRecommendations: true,
              costFromMinor: true,
              embedding: true,
              updatedAt: true,
            },
          });
          scored = rows.map((row) => ({
            ...row,
            semantic: cosineSimilarity(queryVec, toFloatVector(row.embedding)),
          }));
        }
        for (const row of scored) {
          const score = Number(row.semantic) || 0;
          if (score <= 0.1) continue;
          results.push({
            score: Math.round(score * 1000) / 1000,
            source: 'semantic',
            make: row.make,
            model: row.model,
            symptomCategory: row.symptomCategory,
            topRecommendations: Array.isArray(row.topRecommendations) ? row.topRecommendations : [],
            costFromMinor: row.costFromMinor,
            categoryMatch:
              wantedCategory !== 'unknown' && row.symptomCategory === wantedCategory,
          });
        }
      }
    } catch {
      /* semantic optional */
    }
  }

  if (results.length < limit && env.CASE_MEMORY_LEXICAL_FALLBACK) {
    const lexical = await getRelevantCasesLexical(data, limit);
    for (const item of lexical) {
      results.push({
        score: null,
        source: 'lexical',
        make: item.make,
        model: item.model,
        symptomCategory: item.symptomCategory,
        topRecommendations: item.topRecommendations || [],
        costFromMinor: item.costFromMinor,
        categoryMatch: false,
      });
    }
  }

  const deduped = [];
  const seen = new Set();
  for (const row of results.sort((a, b) => (b.score ?? 0) - (a.score ?? 0))) {
    const key = `${row.make}|${row.model}|${row.symptomCategory}|${(row.topRecommendations || []).join(',')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(row);
    if (deduped.length >= limit) break;
  }

  return {
    query: document,
    semanticEnabled: Boolean(env.CASE_MEMORY_SEMANTIC_ENABLED),
    results: deduped,
  };
}

/**
 * @param options
 */
export async function runCaseMemoryBackfill(options: any = {}) {
  return backfillConsultationCases(options);
}
