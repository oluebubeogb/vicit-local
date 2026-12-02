import { ForbiddenException, Injectable, NestMiddleware } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';

/** v35: Super Admin feature switches (Settings). Off = menu hidden and API blocked. */
export type FeatureKey = 'dispatch' | 'attendance' | 'contractors';
export type Features = Record<FeatureKey, boolean>;

const ALL_ON: Features = { dispatch: true, attendance: true, contractors: true };
let cache: { at: number; value: Features } | null = null;

export function invalidateFeatureCache() {
  cache = null;
}

export async function loadFeatures(prisma: PrismaService): Promise<Features> {
  if (cache && Date.now() - cache.at < 10_000) return cache.value;
  const s: any = await prisma.platformSettings.findUnique({ where: { id: 'platform' } }).catch(() => null);
  const value: Features = s
    ? { dispatch: s.featureDispatch !== false, attendance: s.featureAttendance !== false, contractors: s.featureContractors !== false }
    : { ...ALL_ON };
  cache = { at: Date.now(), value };
  return value;
}

/** Which feature a request path belongs to (null = always available). */
export function featureForPath(rawPath: string): FeatureKey | null {
  const p = String(rawPath || '').split('?')[0].replace(/\/+$/, '').toLowerCase();
  if (/^\/dispatches(\/|$)/.test(p)) return 'dispatch';
  if (/^\/contractors(\/|$)/.test(p) || /^\/gate\/contractor-(entry|exit)$/.test(p)) return 'contractors';
  if (/^\/analytics\/attendance(\/|$)/.test(p) || /^\/users\/me\/staff-qr(\/|$)/.test(p) || /^\/users\/staff-badge(\/|$)/.test(p) || /^\/users\/[^/]+\/clear-staff-pin$/.test(p)) return 'attendance';
  return null;
}

export const FEATURE_LABEL: Record<FeatureKey, string> = { dispatch: 'Dispatch', attendance: 'Attendance', contractors: 'Contractors' };

@Injectable()
export class FeaturesMiddleware implements NestMiddleware {
  constructor(private prisma: PrismaService) {}
  async use(req: any, _res: any, next: (err?: any) => void) {
    const key = featureForPath(req.originalUrl || req.url);
    if (!key) return next();
    const f = await loadFeatures(this.prisma);
    if (f[key]) return next();
    next(new ForbiddenException(`${FEATURE_LABEL[key]} is switched off`));
  }
}
