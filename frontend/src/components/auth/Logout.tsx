import { useAuthStore } from "@/stores/useAuthStore";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
const Logout = () => {
  const { signOut } = useAuthStore();
  const navigate = useNavigate();
  const handleleLogout = async () => {
    try {
      await signOut();
      navigate("/signin");
    } catch (error) {
      console.error(error);
    }
  };

  return <Button onClick={handleleLogout}>Logout</Button>;
};

export default Logout;
