import "./globals.css";
import Header from "@/components/Header";

export const metadata = {
  title: "DICT Starlink Reservation & Monitoring System",
  description: "High-fidelity Starlink unit reservation, monitoring, and return log management system for DICT regional offices.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <Header />
        <main className="flex-1 flex flex-col">
          {children}
        </main>
      </body>
    </html>
  );
}
