import { useOpd } from '../../store/opdStore';
import { formatCurrency } from '../../utils/clinical';
import { canPerformAction } from '../../utils/security';
import { Avatar } from '../Avatar';

const DEPT_THEME: Record<string, { bar: string; text: string; btn: string }> = {
  'General Medicine': {
    bar: 'from-teal-500 to-cyan-500',
    text: 'text-teal-700 dark:text-teal-300',
    btn: 'bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700',
  },
  Cardiology: {
    bar: 'from-rose-500 to-pink-500',
    text: 'text-rose-700 dark:text-rose-300',
    btn: 'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700',
  },
  Orthopedics: {
    bar: 'from-blue-500 to-indigo-500',
    text: 'text-blue-700 dark:text-blue-300',
    btn: 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700',
  },
  Pediatrics: {
    bar: 'from-amber-400 to-orange-500',
    text: 'text-amber-700 dark:text-amber-300',
    btn: 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600',
  },
  'ENT & Allergy': {
    bar: 'from-cyan-500 to-sky-500',
    text: 'text-cyan-700 dark:text-cyan-300',
    btn: 'bg-gradient-to-r from-cyan-600 to-sky-600 hover:from-cyan-700 hover:to-sky-700',
  },
  Dermatology: {
    bar: 'from-violet-500 to-purple-500',
    text: 'text-violet-700 dark:text-violet-300',
    btn: 'bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700',
  },
};

export function DoctorsView() {
  const { db, session, toggleDoctorAvailability, navigate } = useOpd();
  if (!db || !session) return null;
  const canToggle = canPerformAction(session.role, 'toggle_doctor_status');

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Doctors & OPD Roster
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          {db.doctors.filter((d) => d.available).length} of {db.doctors.length} consultants currently available for outpatient visits.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {db.doctors.map((doc) => {
          const waiting = db.queue.filter((q) => q.doctorId === doc.id && q.status === 'waiting').length;
          const theme = DEPT_THEME[doc.department] ?? DEPT_THEME['General Medicine'];
          return (
            <article
              key={doc.id}
              className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <div className={`h-2 bg-gradient-to-r ${theme.bar}`} />
              <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-start gap-4">
                    <Avatar name={doc.name} src={doc.avatarUrl} size="xl" />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {doc.name}
                      </h3>
                      <p className={`text-xs font-semibold mt-0.5 ${theme.text}`}>
                        {doc.department}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {doc.qualification}
                      </p>
                      <p className={`text-xs font-semibold mt-2 ${doc.available ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}>
                        {doc.available ? 'Available Now' : 'Off Duty'}
                      </p>
                    </div>
                  </div>

                  <dl className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-y-2.5 text-xs">
                    <div>
                      <dt className="text-slate-500">Room</dt>
                      <dd className="font-medium text-slate-900 dark:text-white">{doc.room}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Consultation Fee</dt>
                      <dd className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">{formatCurrency(doc.fee)}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Experience</dt>
                      <dd className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">{doc.experienceYears} yrs</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Waiting Queue</dt>
                      <dd className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                        {waiting} {waiting === 1 ? 'patient' : 'patients'}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-slate-500">Clinic Schedule</dt>
                      <dd className="text-slate-800 dark:text-slate-200">{doc.schedule}</dd>
                    </div>
                  </dl>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('appointments')}
                    className={`flex-1 h-9 rounded-lg ${theme.btn} text-white text-xs font-semibold shadow-xs transition-all`}
                  >
                    Book Slot
                  </button>
                  {canToggle && (
                    <button
                      type="button"
                      onClick={() => toggleDoctorAvailability(doc.id)}
                      className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      {doc.available ? 'Set Off Duty' : 'Set Available'}
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
