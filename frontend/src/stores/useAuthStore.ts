import type { AuthState } from "@/types/store";
import { disconnectSocket } from "@/lib/socket";
import { toast } from "sonner";
import { create } from "zustand";
import { authService } from "@/service/authService";

const getErrorMessage = (
  error: unknown,
  fallback: string
): string => {
  if (typeof error === "object" && error !== null) {
    const maybeResponse = (error as any).response;
    const message = maybeResponse?.data?.message;
    if (typeof message === "string" && message.trim() !== "") {
      return message;
    }
  }
  return fallback;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  user: null,
  loading: false,

  setAccessToken: (accessToken) => {
    set({ accessToken });
  },
  // bổ sung: để axios interceptor có thể gọi

  clearState: () => {
    disconnectSocket();
    set({ accessToken: null, user: null, loading: false });
  },

  signUp: async (username, password, email, firstName, lastName) => {
    set({ loading: true });
    try {
      const res = await authService.signUp(
        username,
        password,
        email,
        firstName,
        lastName
      );
      const message =
        (res as any)?.message ??
        "Đăng ký thành công! Bạn được chuyển sang trang đăng nhập.";
      toast.success(message);
    } catch (error) {
      console.error(error);
      toast.error(
        getErrorMessage(error, "Đăng ký không thành công, hãy thử lại.")
      );
    } finally {
      set({ loading: false });
    }
  },

  signIn: async (username, password) => {
    set({ loading: true });
    try {
      // service trả { accessToken, ... }
      const res = await authService.signIn(username, password);
      const accessToken = (res as any)?.accessToken;
      if (!accessToken) throw new Error("Không nhận được accessToken");
      get().setAccessToken(accessToken);
      await get().fetchMe();
      const message =
        (res as any)?.message ?? "Chào mừng bạn quay lại với Lwent";
      toast.success(message);
    } catch (error) {
      console.error(error);
      toast.error(
        getErrorMessage(error, "Đăng nhập không thành công, hãy thử lại.")
      );
    } finally {
      set({ loading: false });
    }
  },

  signOut: async () => {
    set({ loading: true });
    try {
      await authService.signOut(); // gọi API (cookie sẽ được clear nếu backend set)
      get().clearState(); // xóa state cục bộ
      toast.success("Đăng xuất thành công");
    } catch (error) {
      console.error(error);
      toast.error(
        getErrorMessage(error, "Đã xảy ra lỗi khi đăng xuất, hãy thử lại.")
      );
    } finally {
      set({ loading: false });
    }
  },

  fetchMe: async () => {
    set({ loading: true });
    try {
      const user = await authService.fetchMe(); // service đã trả sẵn data hoặc data.user
      set({ user: user ?? null });
    } catch (error: any) {
      // 401/404 khi chưa login: im lặng, chỉ clear user
      const status = error?.response?.status;
      if (status !== 401 && status !== 404) {
        console.error(error);
        toast.error(
          getErrorMessage(
            error,
            "Không thể lấy dữ liệu người dùng, hãy thử lại."
          )
        );
      }
      set({
        user: null,
        accessToken: status === 401 ? null : get().accessToken,
      });
    } finally {
      set({ loading: false });
    }
  },
  refresh: async () => {
    try {
      set({ loading: true });
      const { user, fetchMe, setAccessToken } = get();
      const accessToken = await authService.refresh();

      setAccessToken(accessToken);
      if (!user) {
        await fetchMe();
      }
    } catch (error) {
      console.error(error);
      const status = (error as any)?.response?.status;
      if (status && status >= 500) {
        toast.error(
          getErrorMessage(
            error,
            "Hệ thống gặp sự cố khi gia hạn phiên, vui lòng thử lại."
          )
        );
      } else if (!status || (status !== 401 && status !== 403)) {
        toast.error(
          getErrorMessage(
            error,
            "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại."
          )
        );
      }
      get().clearState();
    } finally {
      set({ loading: false });
    }
  },
}));
