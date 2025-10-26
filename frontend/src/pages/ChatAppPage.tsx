import Logout from "@/components/auth/Logout";
import api from "@/lib/axios";
import { useAuthStore } from "@/stores/useAuthStore";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

const ChatAppPage = () => {
  const user = useAuthStore((s) => s.user);
  const handleOnClick = async () => {
    try {
      await api.get("/user/test", { withCredentials: true });
      toast.success("oke");
    } catch (error) {
      toast.error("Thất bại");
      console.error(error);
    }
  };
  return (
    <div>
      {user?.username}
      <Logout />
      <Button onClick={handleOnClick}>Test</Button>
    </div>
  );
};

export default ChatAppPage;
