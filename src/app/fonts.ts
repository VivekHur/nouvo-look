import { Cormorant_Garamond, Inter } from "next/font/google";

export const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
export const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-cormorant",
});

export const fontVars = `${inter.variable} ${cormorant.variable}`;
