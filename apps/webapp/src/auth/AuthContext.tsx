import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from "react";
import { api } from "../lib/apiClient";

export interface User {
	id: string;
	name: string;
	email: string;
}

interface AuthContextValue {
	user: User | null;
	/** true until the initial session check (auth.me) resolves */
	loading: boolean;
	login: (email: string, password: string) => Promise<User>;
	register: (name: string, email: string, password: string) => Promise<User>;
	logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
	const [user, setUser] = useState<User | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		api.auth
			.me()
			.then((res) => setUser(res.body.user))
			.catch(() => setUser(null))
			.finally(() => setLoading(false));
	}, []);

	const login = useCallback(async (email: string, password: string) => {
		const res = await api.auth.login({ payload: { email, password } });
		setUser(res.body.user);
		return res.body.user;
	}, []);

	const register = useCallback(
		async (name: string, email: string, password: string) => {
			const res = await api.auth.register({
				payload: { name, email, password },
			});
			setUser(res.body.user);
			return res.body.user;
		},
		[],
	);

	const logout = useCallback(async () => {
		await api.auth.logout();
		setUser(null);
	}, []);

	const value = useMemo(
		() => ({ user, loading, login, register, logout }),
		[user, loading, login, register, logout],
	);

	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
	const ctx = useContext(AuthContext);
	if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
	return ctx;
}
