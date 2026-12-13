// Settings › Academics' words (ONB-F-006), resolved on the server from messages/en.json (spec
// 4.7) and handed to the client parts, as in the other settings sections. The onboarding steps
// it shows bring their own copy (OnboardingCopy), which also names a subject's fields.

export interface AcademicsCopy {
  context: {
    title: string;
    college: string;
    programme: string;
    semester: string;
    note: string;
    change: string;
    changeCollege: string;
    save: string;
    cancel: string;
  };
  pick: { title: string; lead: string; save: string };
  subjects: {
    title: string;
    /** "Your subjects for {semester}. ...", with {semester} left in for the client. */
    lead: string;
    noneYet: string;
    none: string;
    add: string;
    addTitle: string;
    editTitle: string;
    edit: string;
    archive: string;
    restore: string;
    archived: string;
    save: string;
    cancel: string;
    /** These five keep {name} for the client. */
    editNamed: string;
    archiveNamed: string;
    restoreNamed: string;
    added: string;
    saved: string;
    archivedOne: string;
    restoredOne: string;
  };
  loading: string;
  stillLoading: string;
  /** SYS-900's message, for a change the device couldn't save. */
  failed: string;
  reportProblem: string;
}
