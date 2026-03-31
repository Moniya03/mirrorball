export async function requireUserId() {
  // TODO: integrate Better Auth session once configured
  return process.env.DEV_USER_ID ?? "dev-user";
}
