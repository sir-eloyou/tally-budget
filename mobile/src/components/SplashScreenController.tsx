import { SplashScreen } from "expo-router";
import { useAuth } from "@/ctx";

SplashScreen.preventAutoHideAsync().catch(() => {});

export function SplashScreenController() {
  const { status } = useAuth();
  if (status !== "loading") {
    SplashScreen.hide();
  }
  return null;
}
