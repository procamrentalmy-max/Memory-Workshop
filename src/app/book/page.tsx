import type { Metadata } from "next";
import { PackagesStep } from "./PackagesStep";

export const metadata: Metadata = {
  title: "Book a Session",
  description: "Book your visit: 1 activity with 45 minutes for RM17, or 2 activities with 1 hour for RM32.",
};

export default function PackagesStepPage() {
  return <PackagesStep />;
}
