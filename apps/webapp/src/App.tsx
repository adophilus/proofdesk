import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AgentProvider } from "./agent-chat/context";
import { AuthProvider } from "./auth/AuthContext";
import Layout from "./components/Layout";
import Chat from "./pages/Chat";
import Home from "./pages/Home";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound";
import Register from "./pages/Register";
import TicketHandoff from "./pages/TicketHandoff";

export default function App() {
	return (
		<AuthProvider>
			<BrowserRouter>
				<AgentProvider>
					<Routes>
						<Route element={<Layout />}>
							<Route index element={<Home />} />
							<Route path="chat" element={<Chat />} />
							<Route path="tickets/:id" element={<TicketHandoff />} />

							{/* auth */}
							<Route path="login" element={<Login />} />
							<Route path="register" element={<Register />} />

							<Route path="*" element={<NotFound />} />
						</Route>
					</Routes>
				</AgentProvider>
			</BrowserRouter>
		</AuthProvider>
	);
}
