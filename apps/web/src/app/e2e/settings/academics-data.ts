import type { AcademicsData } from '../../../features/academics';
import { E2E_USER } from '../shell/e2e-user';

// Made-up Settings › Academics data for the Playwright harness (Stage 1 TG12's proof for
// ONB-F-006): NIT Trichy, MCA, Semester I, a few of its courses and one elective slot, and no
// subjects on the server yet, so the page offers the onboarding choices first. Changes land in
// the made-up user's device database; pushes and the semester change find no server.

const NITT = '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f30';
const MCA = '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f31';
const SEM1 = '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f32';
const SEM2 = '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f33';

function course(n: number, code: string, name: string, shortName: string, type: string) {
  return {
    id: `0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f${String(40 + n)}`,
    code,
    name,
    shortName,
    type: type as 'theory' | 'lab' | 'elective' | 'other',
    semesterNumber: type === 'elective' ? null : 1,
    lectureHours: type === 'lab' ? 3 : 4,
    credits: type === 'other' ? 2 : 3,
    electiveGroup: type === 'elective' ? 'A' : null,
  };
}

export const E2E_ACADEMICS: AcademicsData = {
  userId: E2E_USER,
  institutions: [{ id: NITT, name: 'NIT Tiruchirappalli' }],
  institution: { id: NITT, name: 'NIT Tiruchirappalli' },
  programmes: [{ id: MCA, name: 'Master of Computer Applications' }],
  programmeId: MCA,
  semesters: {
    [MCA]: [
      { semester: 1, termId: SEM1, termName: 'July 2026 session' },
      { semester: 2, termId: SEM2, termName: 'January 2027 session' },
    ],
  },
  term: { id: SEM1, name: 'July 2026 session', semester: 1 },
  serverSubjectCount: 0,
  subjects: {
    termId: SEM1,
    semester: 1,
    minAttendancePercent: 75,
    courses: [
      course(1, 'CA701', 'Data Structures', 'DS', 'theory'),
      course(2, 'CA703', 'Operating Systems', 'OS', 'theory'),
      course(3, 'CA705', 'Data Structures Lab', 'DS Lab', 'lab'),
      course(4, 'CA799', 'Mini Project', 'Project', 'other'),
      course(5, 'CA751', 'Data Mining', 'DM', 'elective'),
      course(6, 'CA752', 'Cloud Computing', 'CC', 'elective'),
    ],
    electiveSlots: [
      {
        id: '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f50',
        semesterNumber: 1,
        name: 'Elective-I',
        electiveGroup: 'A',
        credits: 3,
      },
    ],
  },
};
