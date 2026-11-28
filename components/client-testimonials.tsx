"use client";

import { useEffect, useState } from "react";

// Quotes, names and publication permission confirmed by the site owner.
const testimonials = [
  { name: "Ravindra", role: "HR Manager", quote: "Werkly understood our hiring priorities and maintained clear communication throughout the recruitment process." },
  { name: "Henry", role: "Talent Acquisition Lead", quote: "The structured screening process helped us focus our interviews on candidates with relevant experience." },
  { name: "Sasi", role: "Operations Head", quote: "We appreciated the consistent follow-up and coordination between our hiring team and the candidates." },
  { name: "Karishma", role: "Engineering Manager", quote: "The team listened carefully to our technical requirements and sought clarification whenever the role needed more context." },
  { name: "Ajay Singh", role: "Recruitment Manager", quote: "Candidate profiles were presented clearly, making it easier to review qualifications and discuss suitability internally." },
  { name: "Arundhathi", role: "Business Head", quote: "Werkly responded constructively to our feedback and adjusted the search as our requirements became more specific." },
  { name: "Sirisha", role: "HR Business Partner", quote: "Interview scheduling and candidate communication were handled professionally, helping our team stay organised." },
  { name: "Uday Upadhyay", role: "Head of Human Resources", quote: "The coordination continued through offer discussions and joining follow-up, giving us visibility into the next steps." },
];

export function ClientTestimonials() {
  const [index, setIndex] = useState(0);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      if (timer) clearInterval(timer);
      if (!focused && !hovered && !motion.matches && !document.hidden) {
        timer = setInterval(() => setIndex(current => (current + 1) % testimonials.length), 12000);
      }
    };
    sync();
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => { if (timer) clearInterval(timer); motion.removeEventListener("change", sync); document.removeEventListener("visibilitychange", sync); };
  }, [focused, hovered, index]);
  const go = (next: number) => { setIndex((next + testimonials.length) % testimonials.length); };
  return (
    <section aria-labelledby="testimonials-heading" aria-roledescription="carousel" className="section-shell" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocusCapture={() => setFocused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      <div className="overflow-hidden rounded-2xl border border-[#d9e5e2] bg-[#edf3f0]">
        <div className="px-6 pt-7 text-center sm:px-10">
          <p className="eyebrow">Client Testimonials</p>
          <h2 id="testimonials-heading" className="mt-3 text-2xl font-semibold tracking-tight text-[#123b42] sm:text-3xl">Partnerships built on clear communication.</h2>
        </div>
        <div className="overflow-hidden" aria-live={focused ? "polite" : "off"}>
          <div className="flex items-stretch transition-transform duration-500 ease-out motion-reduce:transition-none" style={{ transform: `translateX(-${index * 100}%)` }}>
            {testimonials.map((item, i) => (
              <figure key={item.name} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${testimonials.length}`} aria-hidden={i !== index} className="m-0 w-full min-w-0 shrink-0 px-6 py-7 text-center sm:px-16 sm:py-9">
                <blockquote className="mx-auto max-w-3xl text-lg font-medium leading-relaxed text-[#183d43] sm:text-2xl">“{item.quote}”</blockquote>
                <figcaption className="mt-6"><span className="block font-bold text-[#123b42]">{item.name}</span><span className="mt-1 block text-sm text-[#52686e]">{item.role}</span></figcaption>
              </figure>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 border-t border-[#d9e5e2] px-4 py-4">
          <button type="button" aria-label="Previous testimonial" onClick={() => go(index - 1)} className="h-11 w-11 rounded-full border border-[#9ab3b3] bg-white text-[#123b42]">←</button>
          <span className="text-sm tabular-nums text-[#123b42]">{index + 1} / {testimonials.length}</span>
          <button type="button" aria-label="Next testimonial" onClick={() => go(index + 1)} className="h-11 w-11 rounded-full border border-[#9ab3b3] bg-white text-[#123b42]">→</button>
        </div>
      </div>
    </section>
  );
}
