import { notFound } from "next/navigation";

// Any unknown customer URL shows the translated "not found" page.
export default function CatchAll() {
  notFound();
}
