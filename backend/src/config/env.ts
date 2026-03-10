export const env = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? "predictpool-dev-secret",
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",
  platformFeeBpsDefault: Number(process.env.PLATFORM_FEE_BPS ?? 300)
};
