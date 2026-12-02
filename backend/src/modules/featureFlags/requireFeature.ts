import { asyncHandler } from '../../middleware/asyncHandler.js';
import { sendProblem } from '../../lib/problem.js';
import { apiMessages } from '../../config/apiMessages.js';
import { isFeatureEnabled } from './featureFlags.service.js';
import type { FeatureFlagKey } from './featureFlags.registry.js';

export function requireFeature(key: FeatureFlagKey) {
  return asyncHandler(async (_req, res, next) => {
    if (!(await isFeatureEnabled(key))) {
      sendProblem(res, {
        status: 503,
        detail: apiMessages.common.featureDisabled,
        code: 'FEATURE_DISABLED',
      });
      return;
    }
    next();
  });
}
