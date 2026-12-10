import type { CareerGuideSection } from "./career-guides";

// Teaching examples, not recruiter testimony or actual client/candidate records.
export const careerGuideExamples: Record<string, CareerGuideSection> = {
  "write-a-recruiter-friendly-resume": {
    heading: "Worked example: a one-page early-career resume",
    paragraphs: [
      "Illustrative sample only: replace every bracketed detail with your own information. Keep a section only when it contains relevant, truthful evidence. This is a content outline, not a claim that one layout works for every employer.",
      "[Your name] | [City] | [Phone] | [Email]. Headline: Junior Accounts Executive. Summary: Commerce graduate with internship experience reconciling invoices and maintaining Excel trackers. Seeking an accounts support role. Use this wording only if it describes your actual background.",
      "Experience: [Employer], Accounts Intern, [Month/year–Month/year]. Sample bullet: Matched supplier invoices against purchase orders, recorded mismatches in an Excel tracker, and referred unresolved items to the accounts supervisor. This explains the work and its limits without inventing a saving or improvement percentage.",
      "Education: [Qualification], [Institution], [Year]. Skills: [Tools you have used and tasks performed]. Project: [Problem], [your contribution], [deliverable]. For a fresher without an internship, expand a genuine academic project instead of adding imaginary employment.",
    ],
    bullets: ["Read the first half-page: can someone identify your target role and supporting evidence?", "Check dates against your own records and remove bracketed placeholders.", "Open the downloaded file and select/copy a paragraph to check the reading order."],
  },
  "interview-preparation-checklist": {
    heading: "Practice answer: tell me about a time you solved a problem",
    paragraphs: [
      "The following answer is fictional and demonstrates structure, not a script to claim as your experience: During a college event, our team received duplicate registrations. I was responsible for maintaining the attendee list. I compared email addresses, flagged possible duplicates for confirmation, and created a single checked list for the registration desk. We used that list on the day. Next time I would add a duplicate check before accepting entries.",
      "The answer gives context, personal responsibility, specific actions, an observable result, and a lesson. It does not claim a numerical improvement without evidence. For an experienced candidate, use a work example that you can discuss without exposing confidential information.",
      "Practise follow-ups: What did you do yourself? What alternative did you consider? How did you check the result? If you cannot answer, choose a better-supported example. For an unfamiliar tool, say what you have used and what you would need to learn rather than claiming proficiency.",
    ],
    bullets: ["Prepare one example each for teamwork, a mistake, and a difficult deadline.", "Aim for a concise first answer, then let the interviewer ask for detail.", "Ask: What would successful performance in the first three months look like?"],
  },
  "evaluate-a-job-offer": {
    heading: "A comparison sheet you can complete before accepting",
    paragraphs: ["Create two columns, one per offer, and a third for unanswered questions. Copy figures and conditions from the written offers rather than relying on a verbal headline. Mark missing details as unknown, not zero.", "Illustrative comparison: one role lists fixed pay plus a variable component; another lists only total CTC. Do not compare the totals as if they were guaranteed take-home pay. Ask for the breakdown, variable-pay conditions, work location, reporting arrangement, probation terms, and joining date in writing. Use your own costs and priorities; this worksheet does not calculate tax or advise which offer to accept."],
    bullets: ["Record fixed pay, variable conditions, benefits and deductions separately.", "List commute, shift pattern, travel and relocation requirements.", "Write the person responsible for each unanswered question and the agreed response date."],
  },
  "read-a-job-description-before-applying": {
    heading: "Worked example: convert a requirement into evidence",
    paragraphs: ["Suppose a vacancy asks for supplier coordination, Excel reporting, and experience in a manufacturing environment. Make three rows: requirement, your evidence, and gap or question. For supplier coordination, a genuine example might be tracking delivery dates and escalating delayed orders. For Excel, specify the report you built and the functions you actually used.", "If your experience is in another industry, record that as a gap and explain the transferable task without claiming manufacturing experience. Ask whether the industry requirement is essential. A job title alone does not establish fit; the tasks and constraints matter."],
    bullets: ["Save the job ID and a copy of the description for interview preparation.", "Confirm location and shift expectations before assuming remote work.", "Apply with a tailored, truthful resume; do not add every keyword indiscriminately."],
  },
  "explain-a-career-break-professionally": {
    heading: "Sample wording with clear boundaries",
    paragraphs: ["Illustrative wording: I took a career break from [month/year] to [month/year] for personal responsibilities. I am now available for [realistic schedule]. Before the break I worked on [relevant task], and I have recently refreshed [skill, if true] through [specific activity].", "You do not need to turn private circumstances into a detailed story. Keep dates accurate and return the conversation to your current availability and evidence of readiness. If you did not complete training or freelance work, do not add it to fill the gap."],
    bullets: ["Use the same dates on the application and resume.", "Prepare one recent work sample if it is relevant and you can share it.", "Be realistic about notice, travel and working hours."],
  },
  "verify-recruitment-messages-and-avoid-job-scams": {
    heading: "A suspicious message: what to do next",
    paragraphs: ["Illustrative message: You are selected without an interview. Pay a refundable deposit today to release your offer. Treat the urgency, payment demand and lack of a verifiable selection process as reasons to stop and investigate, not proof that the sender represents the named employer.", "Do not pay or share passwords, OTPs, identity scans or bank information. Independently type the organisation's known website address and contact it through the published channel. Do not verify the message using only the phone number or link inside that same message. For a message claiming to be Werkly, send the job ID and sender details to hr@werkly.in; redact sensitive information from screenshots."],
    bullets: ["Preserve the message and payment request as evidence.", "Verify the role, sender and process separately.", "If you already shared financial credentials, contact your bank through its official channel promptly."],
  },
  "write-an-effective-hiring-brief": {
    heading: "A hiring brief template for an intake meeting",
    paragraphs: ["Complete this with the hiring manager: role purpose; first three-month deliverables; reporting line; location and schedule; essential skills with evidence; trainable skills; approved compensation range; interview stages; decision owner; target joining date. Mark unapproved items explicitly.", "For example, replace good Excel skills with the actual task: maintain the weekly inventory report and investigate mismatches. Ask what evidence would demonstrate that capability. Do not copy a senior employee's entire history into an entry-level requirement."],
    bullets: ["Separate must-have criteria from preferences.", "Resolve conflicting location or salary information before publishing.", "Record the brief's approval date and owner so changes can be traced."],
  },
  "build-a-structured-interview-scorecard": {
    heading: "Example: score evidence, not confidence",
    paragraphs: ["For a coordination role, one criterion could be handling a delayed delivery. Ask every candidate to explain how they would check the cause, notify stakeholders, and track follow-up. Use the same prompt and comparable time.", "An illustrative three-point rubric: 1 — proposes action without checking facts or ownership; 2 — verifies the delay and names who needs an update; 3 — also prioritises the impact, agrees next actions and explains how progress will be tracked. Adjust this rubric to the actual job before using it; it is not a validated assessment instrument."],
    bullets: ["Record the candidate's evidence beside each score.", "Let interviewers record independent scores before discussing them.", "Use job-related criteria and avoid judging accent, personal similarity or unsupported impressions."],
  },
  "keep-candidates-informed-during-hiring": {
    heading: "Three messages to adapt to the actual stage",
    paragraphs: ["Application acknowledgement: Thank you for applying for [role/job ID]. We have received your application. We will contact you if your profile progresses. This message does not confirm an interview.", "Delay update: The decision for [role] is still pending. We expect to provide a further update by [date agreed with the decision owner]. Please let us know if your availability changes. Do not invent a deadline if no one has agreed to it.", "Closure update: Thank you for your time discussing [role]. We are not progressing your application for this opening. We appreciate your interest. Share specific feedback only when accurate, authorised and appropriate; avoid promises about future vacancies."],
    bullets: ["Include the role and stage so the recipient knows which process you mean.", "Remove internal comments and other candidates' information before sending.", "Log the promised next update and send it even if the decision is still pending."],
  },
};
