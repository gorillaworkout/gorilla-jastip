import type React from "react"
import type { Metadata, Viewport } from "next"
import { Inter, Playfair_Display } from "next/font/google"
import "./globals.css"
import { AuthProvider } from "@/contexts/auth-context"
import { ReduxProvider } from "@/contexts/redux-provider"
import { Toaster } from "@/components/ui/toaster"
import { ClientOnly } from "@/components/client-only"
import { PwaRegister } from "@/components/pwa-register"

const inter = Inter({
	subsets: ["latin"],
	display: "swap",
	variable: "--font-inter",
})

const playfair = Playfair_Display({
	subsets: ["latin"],
	display: "swap",
	variable: "--font-playfair",
})

const BASE = "https://jastipdigw.gorillaworkout.id"

export const metadata: Metadata = {
	metadataBase: new URL(BASE),
	title: {
		default: "JastipdiGW – Jastip Japan & Indonesia Personal Shopping",
		template: "%s | JastipdiGW",
	},
	description:
		"JastipdiGW brings items between Indonesia and Japan (jastip) and checks out from Japanese marketplaces for you. Fast, safe and transparent.",
	keywords: [
		"jastip",
		"jasa titip",
		"jastip jepang",
		"titip barang jepang",
		"checkout rakuten",
		"checkout amazon jp",
		"mercari",
		"indonesia jepang",
	],
	authors: [{ name: "Bayu Darmawan" }],
	creator: "Bayu Darmawan",
	publisher: "JastipdiGW",
	icons: {
		icon: [
			{ url: "/favicon.ico", sizes: "any" },
			{ url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
			{ url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
		],
		apple: [
			{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
		],
	},
	manifest: "/site.webmanifest",
	appleWebApp: {
		capable: true,
		title: "JastipdiGW",
		statusBarStyle: "default",
	},
	openGraph: {
		type: "website",
		locale: "en_US",
		url: "https://jastipdigw.gorillaworkout.id",
		siteName: "JastipdiGW",
		title: "JastipdiGW - Jastip from Japan to Indonesia",
		description: "Jastip personal shopping from Japan to Indonesia and back. Safe, trusted and transparent. Order now!",
		images: [
			{
				url: "/jastipdigw.png",
				width: 1200,
				height: 630,
				alt: "JastipdiGW Logo",
				type: "image/png",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "JastipdiGW - Jastip from Japan to Indonesia",
		description: "Jastip personal shopping from Japan to Indonesia and back. Safe, trusted and transparent. Order now!",
		images: ["/jastipdigw.png"],
		creator: "@jastipdigw",
	},
	alternates: {
		canonical: `${BASE}/`,
	},
	robots: {
		index: true,
		follow: true,
		googleBot: {
			index: true,
			follow: true,
			'max-snippet': -1,
			'max-image-preview': 'large',
			'max-video-preview': -1,
		},
	},
	generator: "Gorichan",
}

export const viewport: Viewport = {
	themeColor: "#000000",
}

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode
}>) {
	return (
		<html lang="en" className={`${inter.variable} ${playfair.variable}`} suppressHydrationWarning>
			<body className="font-sans antialiased" suppressHydrationWarning>
				<ClientOnly>
					<ReduxProvider>
						<AuthProvider>{children}</AuthProvider>
					</ReduxProvider>
					<Toaster />
					<PwaRegister />
				</ClientOnly>
			</body>
		</html>
	)
}
