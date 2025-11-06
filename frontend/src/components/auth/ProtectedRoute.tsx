import { useAuthStore } from "@/stores/useAuthStore";
import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router";

const ProtectedRoute = () => {
  const { accessToken, loading, refresh, fetchMe } = useAuthStore();
  const [starting, setStarting] = useState(true);
  useEffect(() => {
    const init = async () => {
      try {
        if (!accessToken) {
          await refresh();
        }

        const latestState = useAuthStore.getState();
        if (latestState.accessToken && !latestState.user) {
          await fetchMe();
        }
      } finally {
        setStarting(false);
      }
    };

    init();
  }, [accessToken, fetchMe, refresh]);

  if (starting || loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        Đang tải trang...
      </div>
    );
  }
  if (!accessToken) {
    return <Navigate to="/signin" replace />;
  }
  return <Outlet></Outlet>;
};

export default ProtectedRoute;
