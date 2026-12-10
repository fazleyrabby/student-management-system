import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type DemoRole = "staff" | "student";

export const demoRoleCookie = "registry-demo-role";
export const demoStudentCookie = "registry-demo-student";

export const demoCookieOptions = { httpOnly: true, sameSite: "lax", path: "/" } as const;

export async function requireDemoRole(role: DemoRole) {
  const cookieStore = await cookies();
  if (cookieStore.get(demoRoleCookie)?.value !== role) {
    redirect("/");
  }
  return cookieStore;
}
