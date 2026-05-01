import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/lib/auth/context";
import AppShell from "@/AppShell";
import Home from "@/pages/Home";
import ArtView from "@/pages/ArtView";
import ArtEdit from "@/pages/ArtEdit";
import Admin from "@/pages/Admin";
import Gallery from "@/pages/Gallery";
import MyArt from "@/pages/MyArt";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/admin" element={<Admin />} />
          <Route element={<AppShell />}>
            <Route path="/" element={<Home />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/my-art" element={<MyArt />} />
            <Route path="/art/:slug" element={<ArtView />} />
            <Route path="/art/:slug/edit" element={<ArtEdit />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
