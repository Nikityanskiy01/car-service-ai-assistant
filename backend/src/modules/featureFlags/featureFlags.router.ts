import { Router } from 'express';
import { z } from 'zod';
import { authJwt } from '../../middleware/authJwt.js';
import { requireRole } from '../../middleware/requireRole.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { validateBody } from '../../middleware/validate.js';
import { sendProblem } from '../../lib/problem.js';
import { apiMessages } from '../../config/apiMessages.js';
import { getEnv } from '../../config/env.js';
import { writeAdminAudit } from '../admin/admin.audit.js';
import { isFeatureFlagKey } from './featureFlags.registry.js';
import * as featureFlagsService from './featureFlags.service.js';

const patchSchema = z.object({
  enabled: z.boolean(),
});

export const featureFlagsAdminRouter = Router();
featureFlagsAdminRouter.use(authJwt);
featureFlagsAdminRouter.use(requireRole('ADMINISTRATOR'));

featureFlagsAdminRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json({
      items: await featureFlagsService.listFeatureFlags(),
      staffSecurity: {
        staff2faRequired: getEnv().STAFF_2FA_REQUIRED,
        source: 'env' as const,
        envKey: 'STAFF_2FA_REQUIRED',
      },
    });
  }),
);

featureFlagsAdminRouter.patch(
  '/:key',
  validateBody(patchSchema),
  asyncHandler(async (req, res) => {
    const key = String(req.params.key || '');
    if (!isFeatureFlagKey(key)) {
      sendProblem(res, { status: 404, detail: apiMessages.common.notFound, code: 'NOT_FOUND' });
      return;
    }
    const view = await featureFlagsService.patchFeatureFlag(key, req.validatedBody.enabled);
    await writeAdminAudit(req.user!.id, 'FEATURE_FLAG_PATCH', 'feature_flag', key, {
      enabled: req.validatedBody.enabled,
      resolved: view.enabled,
      source: view.source,
    });
    res.json(view);
  }),
);
