import { Button } from "@/components/ui/button";
import { useChatStore } from "@/stores/useChatStore";
import { useAuthStore } from "@/stores/useAuthStore";
import { useNavigate } from "react-router";
const Logout = () => {
  const { signOut } = useAuthStore();
  const resetChat = useChatStore((state) => state.reset);
  const navigate = useNavigate();
  const handleleLogout = async () => {
    try {
      await signOut();
      resetChat();
      navigate("/signin");
    } catch (error) {
      console.error(error);
    }
  };

  return <Button onClick={handleleLogout}>Logout</Button>;
};

export default Logout;
