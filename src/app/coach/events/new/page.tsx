import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import EventForm from "@/components/events/EventForm";

export default function NewEventPage() {
  return (
    <div className="pb-12 max-w-3xl">
      <Link href="/coach/events" className="inline-flex items-center gap-1.5 text-white/40 hover:text-white text-sm mb-6 transition">
        <ArrowLeft size={14} /> Events
      </Link>
      <h1 className="text-3xl font-black mb-6">New Event</h1>
      <EventForm />
    </div>
  );
}
