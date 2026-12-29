import { startTransition, useState, useEffect, useMemo, memo } from 'react';
import { useLocale } from 'next-intl';
import { ActivityEntity, AttendanceStatus, MarkActivityAttendanceDto, ActivityRegistrationEntity } from '@/types/activities';
import { useActivityAttendance } from '@/lib/api/hooks/use-activity-attendance';
import { Button } from '@/components/ui/button/Button';
import { Card } from '@/components/ui/card/Card';
import Input from '@/components/form/input/InputField';
import { Spinner } from '@/components/ui/spinner';
import { toast } from 'sonner';
import { Check, AlertCircle, Download, FileDown } from 'lucide-react';
import clsx from 'clsx';
import { format } from 'date-fns';

interface AttendanceTabProps {
  activity: ActivityEntity;
  t: (key: string) => string;
}

// -----------------------------------------------------------------------------
// Sub-components (Extracted for Performance & Maintainability)
// -----------------------------------------------------------------------------

const AttendanceStats = ({ stats, t }: { stats: any, t: (key: string) => string }) => {
  if (!stats) return null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      <StatsCard 
        label={t('attendance.rate')} 
        value={`${stats.attendanceRate}%`} 
        colorClass="text-blue-700 dark:text-blue-300" 
        bgClass="bg-blue-50 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800"
      />
      <StatsCard 
        label={t('attendance.present')} 
        value={stats.presentCount} 
        colorClass="text-green-700 dark:text-green-300" 
        bgClass="bg-green-50 dark:bg-green-900/20 border-green-100 dark:border-green-800"
      />
      <StatsCard 
        label={t('attendance.absent')} 
        value={stats.absentCount} 
        colorClass="text-red-700 dark:text-red-300" 
        bgClass="bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800"
      />
      <StatsCard 
        label={t('attendance.late')} 
        value={stats.lateCount} 
        colorClass="text-yellow-700 dark:text-yellow-300" 
        bgClass="bg-yellow-50 dark:bg-yellow-900/20 border-yellow-100 dark:border-yellow-800"
      />
    </div>
  );
};

const StatsCard = ({ label, value, colorClass, bgClass }: any) => (
  <Card className={`p-4 border ${bgClass}`}>
    <div className={`text-sm font-medium opacity-80 ${colorClass}`}>{label}</div>
    <div className={`text-2xl font-bold ${colorClass}`}>{value}</div>
  </Card>
);
StatsCard.displayName = 'StatsCard';

// Memoized Row Component to prevent re-rendering entire table on single row change
const StudentAttendanceRow = memo(({ 
  reg, 
  status, 
  onStatusChange 
}: { 
  reg: ActivityRegistrationEntity; 
  status: AttendanceStatus | undefined; 
  onStatusChange: (id: string, status: AttendanceStatus) => void;
}) => {
  const locale = useLocale();
  const studentName = (locale === 'ar' ? reg.student?.nameAr : undefined) || reg.student?.user?.fullName || reg.student?.fullName || '—';
  const studentInitials = studentName.charAt(0);
  const gradeInfo = `${reg.student?.gradeLevel?.name || '-'} - ${reg.student?.class?.name || '-'}`;

  return (
    <tr className={clsx(
      "transition-colors duration-150",
      status === AttendanceStatus.Absent ? "bg-red-50/30 dark:bg-red-900/10" : "hover:bg-gray-50 dark:hover:bg-gray-700/50"
    )}>
      <td className="px-6 py-4 whitespace-nowrap">
        <div className="flex items-center">
          <div className="flex-shrink-0 h-10 w-10 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-primary-700 dark:text-primary-400 font-bold text-sm ring-2 ring-white dark:ring-gray-800">
            {studentInitials}
          </div>
          <div className="ml-4 rtl:mr-4 rtl:ml-0">
            <div className="text-sm font-medium text-gray-900 dark:text-white">
              {studentName}
            </div>
            {reg.student?.studentCode && <div className="text-xs text-text-muted"><bdi>{reg.student.studentCode}</bdi></div>}
            <div className="text-sm text-gray-500 dark:text-gray-400">
              {gradeInfo}
            </div>
          </div>
        </div>
      </td>
      
      {/* Status Selection Implementation using Radio Group pattern for accessibility */}
      <StatusCell 
        checked={status === AttendanceStatus.Present} 
        onChange={() => onStatusChange(reg.studentId, AttendanceStatus.Present)}
        color="text-green-600 focus:ring-green-500"
      />
      <StatusCell 
        checked={status === AttendanceStatus.Absent} 
        onChange={() => onStatusChange(reg.studentId, AttendanceStatus.Absent)}
        color="text-red-600 focus:ring-red-500"
      />
      <StatusCell 
        checked={status === AttendanceStatus.Late} 
        onChange={() => onStatusChange(reg.studentId, AttendanceStatus.Late)}
        color="text-yellow-600 focus:ring-yellow-500"
      />
    </tr>
  );
}, (prev, next) => prev.status === next.status && prev.reg.id === next.reg.id); // Custom comparison for performance

const StatusCell = ({ checked, onChange, color }: { checked: boolean, onChange: () => void, color: string }) => (
  <td className="px-6 py-4 whitespace-nowrap text-center">
    <label className="inline-flex items-center justify-center cursor-pointer p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
      <input
        type="radio"
        className={`w-5 h-5 border-gray-300 dark:border-gray-600 ${color} cursor-pointer`}
        checked={checked}
        onChange={onChange}
      />
    </label>
  </td>
);

// -----------------------------------------------------------------------------
// Main Component
// -----------------------------------------------------------------------------

export function AttendanceTab({ activity, t }: AttendanceTabProps) {
  // Use today's date formatted as YYYY-MM-DD
  const today = useMemo(() => new Date().toISOString().split('T')[0], []);
  
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, AttendanceStatus>>({});
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  
  const { attendance, isLoadingAttendance, markSession, stats, isLoadingStats } = useActivityAttendance(activity.id, selectedDate);
  const attendanceRecords = attendance?.data || [];
  const statsData = stats?.data || null;

  // Sync state with backend data when fetched
  useEffect(() => {
    if (attendanceRecords.length > 0) {
      const map: Record<string, AttendanceStatus> = {};
      attendanceRecords.forEach(record => {
        map[record.studentId] = record.status;
});
StudentAttendanceRow.displayName = 'StudentAttendanceRow';
      startTransition(() => {
        setAttendanceMap(map);
        setHasUnsavedChanges(false);
      });
    } else {
      startTransition(() => {
        setAttendanceMap({}); // Reset if no data
        setHasUnsavedChanges(false);
      });
    }
  }, [attendanceRecords, selectedDate]);

  // Handlers
  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setAttendanceMap(prev => ({ ...prev, [studentId]: status }));
    setHasUnsavedChanges(true);
  };

  const handleMarkAllPresent = () => {
    if (!activity.registrations) return;
    
    const map: Record<string, AttendanceStatus> = { ...attendanceMap };
    let changed = false;
    
    activity.registrations.forEach(reg => {
      // Only mark if not already set (preserve existing Late/Absent if needed, or overwrite? usually overwrite for "Mark All")
      // User Story: "I want to mark Bulk Present and just untick absentees" -> implies Overwrite empty, but maybe respect existing?
      // Let's overwrite for simple "Bulk Action" behavior, user can correct after.
      if (map[reg.studentId] !== AttendanceStatus.Present) {
        map[reg.studentId] = AttendanceStatus.Present;
        changed = true;
      }
    });
    
    if (changed) {
      setAttendanceMap(map);
      setHasUnsavedChanges(true);
    }
  };

  const handleSave = async () => {
    try {
      if (Object.keys(attendanceMap).length === 0) return;

      const payload: MarkActivityAttendanceDto = {
        activityId: activity.id,
        date: selectedDate,
        studentStatuses: attendanceMap
      };

      await markSession.mutateAsync(payload);
      toast.success(t('attendance.saved'));
      setHasUnsavedChanges(false);
    } catch (error) {
      console.error('Failed to save attendance', error);
      toast.error(t('messages.error'));
    }
  };
  
  const handleExport = () => {
    if (!activity.registrations) return;
    
    // 1. Define CSV Headers
    const headers = ['Student Name', 'Grade', 'Class', 'Date', 'Status'];
    
    // 2. Map Data
    const rows = activity.registrations.map(reg => {
      const studentName = reg.student?.user?.fullName || reg.student?.fullName || 'Unknown';
      const grade = reg.student?.gradeLevel?.name || '-';
      const className = reg.student?.class?.name || '-';
      const status = attendanceMap[reg.studentId] || 'Pending';
      
      return [
        `"${studentName}"`, // Quote strings to handle commas
        grade,
        className,
        selectedDate,
        status
      ];
    });
    
    // 3. Construct CSV Content
    const csvContent = [
      headers.join(','), 
      ...rows.map(row => row.join(','))
    ].join('\n');
    
    // 4. Trigger Download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${activity.name}_Attendance_${selectedDate}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // derived state
  const isSaveDisabled = markSession.isPending || !hasUnsavedChanges;

  if (!activity.registrations || activity.registrations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center text-gray-500 bg-gray-50 dark:bg-gray-800/10 rounded-lg border border-dashed border-gray-200 dark:border-gray-700">
        <AlertCircle className="w-12 h-12 mb-4 text-gray-400" />
        <h3 className="text-lg font-medium text-gray-900 dark:text-white">{t('attendance.noStudentsTitle') || 'No Students Enrolled'}</h3>
        <p className="max-w-sm mt-2">{t('attendance.noStudents')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* 1. Statistics Section */}
      {!isLoadingStats && statsData && <AttendanceStats stats={statsData} t={t} />}

      {/* 2. Controls & Filters */}
      <div className="flex flex-col sm:flex-row justify-between items-end gap-4 bg-white dark:bg-gray-800 p-5 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="w-full sm:w-auto space-y-2">
          <Input
            label={t('attendance.selectDate')}
            type="date"
            value={selectedDate}
            max={today} // Prevent future dates
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-full sm:w-64"
          />
        </div>
        
        <div className="flex gap-3 w-full sm:w-auto">
          {/* Export Button */}
          <Button
            variant="outline"
            onClick={handleExport}
            className="flex-1 sm:flex-none justify-center"
            title="Export to CSV"
          >
            <Download className="w-4 h-4 text-gray-500" />
          </Button>

          <Button 
            variant="secondary" 
            onClick={handleMarkAllPresent}
            className="flex-1 sm:flex-none justify-center"
          >
            <Check className="w-4 h-4 mr-2" />
            {t('attendance.markAllPresent')}
          </Button>
          
          <Button 
            onClick={handleSave} 
            disabled={isSaveDisabled}
            className={clsx(
              "flex-1 sm:flex-none justify-center transition-all",
              hasUnsavedChanges ? "ring-2 ring-primary-500/20" : ""
            )}
          >
            {markSession.isPending ? <Spinner className="w-4 h-4 mr-2" /> : null}
            {t('attendance.save')}
          </Button>
        </div>
      </div>

      {/* 3. Attendance Table */}
      <Card className="overflow-hidden shadow-sm border-gray-200 dark:border-gray-700">
        {isLoadingAttendance ? (
          <div className="py-20 flex flex-col items-center justify-center text-gray-500">
            <Spinner className="w-8 h-8 text-primary-600 mb-4" />
            <p>{t('common.loading')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50/80 dark:bg-gray-800/80 backdrop-blur-sm">
                <tr>
                  <th scope="col" className="px-6 py-4 text-start text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {t('fields.participants')}
                  </th>
                  <th scope="col" className="px-6 py-4 text-center text-xs font-semibold text-green-600 dark:text-green-400 uppercase tracking-wider w-32">
                    {t('attendance.present')}
                  </th>
                  <th scope="col" className="px-6 py-4 text-center text-xs font-semibold text-red-600 dark:text-red-400 uppercase tracking-wider w-32">
                    {t('attendance.absent')}
                  </th>
                  <th scope="col" className="px-6 py-4 text-center text-xs font-semibold text-yellow-600 dark:text-yellow-400 uppercase tracking-wider w-32">
                    {t('attendance.late')}
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {activity.registrations.map((reg) => (
                  <StudentAttendanceRow 
                    key={reg.id}
                    reg={reg}
                    status={attendanceMap[reg.studentId]}
                    onStatusChange={handleStatusChange}
                  />
                ))}
              </tbody>
            </table>
            
            {/* Empty State within table? Not needed if main check passes */}
            {activity.registrations.length > 50 && (
               <div className="px-6 py-3 bg-gray-50 dark:bg-gray-800/50 text-xs text-center text-gray-500 border-t border-gray-200 dark:border-gray-700">
                 Showing all {activity.registrations.length} students
               </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
