import { signOut } from "next-auth/react";
import type { AppDispatch } from "@/app/redux";
import { setSessionCredentials } from "@/state";
import { api } from "@/state/api";
import { cancelWakeBackend } from "@/lib/wake-backend";

export async function logout(dispatch: AppDispatch): Promise<void> {
  cancelWakeBackend();
  dispatch(setSessionCredentials({ backendToken: null, mongoId: null }));
  dispatch(api.util.resetApiState());
  await signOut({ callbackUrl: "/login" });
}
