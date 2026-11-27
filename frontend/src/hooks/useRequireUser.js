import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PMS from "../utils/pms";

// React version of PMS.requireUser(): returns the signed-in user, or sends
// the visitor to the login page (and returns null) when nobody is signed in.
export default function useRequireUser() {
    const navigate = useNavigate();
    const [user] = useState(() => {
        const current = PMS.getUser();
        return current && current.id ? current : null;
    });

    useEffect(() => {
        if (!user) {
            navigate("/login", { replace: true });
        }
    }, [user, navigate]);

    return user;
}
