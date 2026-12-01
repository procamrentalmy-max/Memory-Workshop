import { redirect } from "next/navigation";

/** Online booking of visits is paused (walk-in only); the photobooth is booked on /photobooth. */
export default function OldBookingStep() {
  redirect("/book");
}
