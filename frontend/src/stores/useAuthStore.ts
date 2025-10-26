import { create } from "zustand";
import { toast } from "sonner";
import { authService } from "@/service/authService";
import type { AuthState } from "@/types/store";

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  user: null,
  loading: false,

  setAccessToken: (accessToken) => {
    set({ accessToken });
  },
  // bổ sung: để axios interceptor có thể gọi

  clearState: () => set({ accessToken: null, user: null, loading: false }),

  signUp: async (username, password, email, firstName, lastName) => {
    set({ loading: true });
    try {
      await authService.signUp(username, password, email, firstName, lastName);
      toast.success(
        "Đăng ký thành công! Bạn được chuyển sang trang đăng nhập."
      );
    } catch (error) {
      console.error(error);
      toast.error("Đăng ký không thành công");
    } finally {
      set({ loading: false });
    }
  },

  signIn: async (username, password) => {
    set({ loading: true });
    try {
      // service trả { accessToken, ... }
      const { accessToken } = await authService.signIn(username, password);
      if (!accessToken) throw new Error("Không nhận được accessToken");
      get().setAccessToken(accessToken);
      await get().fetchMe();
      toast.success("Chào mừng bạn quay lại với Moji");
    } catch (error) {
      console.error(error);
      toast.error("Đăng nhập không thành công!");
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
      toast.error("Lỗi xảy ra khi logout. Hãy thử lại");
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
        toast.error("Lỗi xảy ra khi lấy dữ liệu người dùng. Hãy thử lại!");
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
      toast.error("Phiên đăng nhập đã hết hạn vui lòng đăng nhập lại");
      get().clearState();
    } finally {
      set({ loading: false });
    }
  },
}));
