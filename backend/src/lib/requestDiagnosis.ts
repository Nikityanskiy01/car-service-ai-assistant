export function getDiagnosisFromSession(session: any) {
  if (!session?.flowState || typeof session.flowState !== 'object' || Array.isArray(session.flowState)) {
    return null;
  }
  return session.flowState.diagnosis || null;
}

export function getUrgencyFromRequest(row: any) {
  const diagnosis = getDiagnosisFromSession(row.consultationSession);
  return diagnosis?.urgency ? String(diagnosis.urgency).toLowerCase() : null;
}
