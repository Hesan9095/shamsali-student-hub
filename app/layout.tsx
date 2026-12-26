import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title:'شمسعلی | خانهٔ دانشجویان شبکه', description:'خانهٔ مشترک دانشجویان شبکه‌های کامپیوتری دانشگاه شهید شمسی‌پور؛ برنامه، دروس و منابع', icons:{icon:'/favicon.svg'} };
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="fa" dir="rtl"><body>{children}</body></html>}
