'use client';

import { useLocale, useTranslations } from 'next-intl';
import { ActivityEntity } from '@/types/activities';
import { Card } from '@/components/ui/card/Card'; // Assuming export
import { MapPin, Calendar, Users, Info, Clock, CheckCircle2, UserPlus, UserMinus, MonitorPlay } from 'lucide-react';
import Badge from '@/components/ui/badge/Badge';
import { format } from 'date-fns';
import Button from '@/components/ui/button/Button';
import { useAddSupervisor, useRemoveSupervisor, useRegisterStudent, useUnregisterStudent } from '@/lib/api/hooks/use-activities';
import { useState } from 'react';
import Input from '@/components/form/input/InputField';
import { Modal } from '@/components/ui/modal';
import Select from '@/components/form/Select'; // Using Select for teacher/student dropdown
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { resolveStudentLabel, resolveTeacherLabel, searchStudentOptions, searchTeacherOptions } from '@/lib/api/entity-lookups';

import { AttendanceTab } from './AttendanceTab';

interface ActivityDetailsProps {
    activity: ActivityEntity;
    locale: string;
}

export function ActivityDetails({ activity, locale }: ActivityDetailsProps) {
    const t = useTranslations('activities');
    const [activeTab, setActiveTab] = useState<'overview' | 'supervisors' | 'students' | 'attendance'>('overview');

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">{activity.name}</h1>
                    <p className="text-muted-foreground text-gray-500">{activity.category}</p>
                </div>
                <div className="flex gap-2">
                    <Badge variant="solid" color={activity.status === 'ACTIVE' ? 'success' : 'light'}>
                        {t(`status.${activity.status.toLowerCase()}`)}
                    </Badge>
                </div>
            </div>

            {/* Simple Tabs Implementation */}
            <div className="border-b border-gray-200 dark:border-gray-700">
                <nav className="-mb-px flex space-x-8" aria-label="Tabs">
                    {['overview', 'supervisors', 'students', 'attendance'].map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab as any)}
                            className={`
                                py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap
                                ${activeTab === tab
                                    ? 'border-primary text-primary'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'}
                            `}
                        >
                            {t(`tabs.${tab}`)}
                        </button>
                    ))}
                </nav>
            </div>

            <div className="mt-4">
                {activeTab === 'overview' && <OverviewTab activity={activity} t={t} />}
                {activeTab === 'supervisors' && <SupervisorsTab activity={activity} t={t} />}
                {activeTab === 'students' && <StudentsTab activity={activity} t={t} />}
                {activeTab === 'attendance' && <AttendanceTab activity={activity} t={t} />}
            </div>
        </div>
    );
}

function OverviewTab({ activity, t }: { activity: ActivityEntity; t: any }) {
    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Card className="col-span-2">
                 <div className="p-6 space-y-4">
                    <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-white mb-4">{t('tabs.overview')}</h3>
                    
                    <div>
                        <h4 className="font-semibold mb-1 text-sm text-gray-700 dark:text-gray-300">{t('fields.description')}</h4>
                        <p className="text-gray-600 dark:text-gray-400">{activity.description || '-'}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <h4 className="font-semibold mb-1 flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                                <MapPin className="h-4 w-4" /> {t('fields.location')}
                            </h4>
                            <p className="text-gray-600 dark:text-gray-400">{activity.location || '-'}</p>
                        </div>
                         <div>
                            <h4 className="font-semibold mb-1 flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                                <Users className="h-4 w-4" /> {t('fields.participants')}
                            </h4>
                            <p className="text-gray-600 dark:text-gray-400">
                                {activity.currentParticipants} / {activity.maxParticipants || '∞'}
                            </p>
                        </div>
                    </div>
                </div>
            </Card>

            <Card>
                <div className="p-6 space-y-4">
                    <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-white mb-4">{t('fields.startDate')}</h3>
                    <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                        <Calendar className="h-4 w-4" />
                        <span className="font-medium">
                            {activity.startDate ? format(new Date(activity.startDate), 'MMM d, yyyy') : '-'}
                        </span>
                    </div>
                    {activity.endDate && (
                        <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                            <CheckCircle2 className="h-4 w-4" />
                             <span className="font-medium">
                                {format(new Date(activity.endDate), 'MMM d, yyyy')}
                            </span>
                        </div>
                    )}
                </div>
            </Card>
        </div>
    );
}

function SupervisorsTab({ activity, t }: { activity: ActivityEntity; t: any }) {
    const removeSupervisor = useRemoveSupervisor();
    const [isAddOpen, setIsAddOpen] = useState(false);

    return (
        <Card>
             <div className="p-6">
                <div className="flex flex-row items-center justify-between mb-6">
                    <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-white">{t('tabs.supervisors')}</h3>
                     <Button size="sm" onClick={() => setIsAddOpen(true)}>
                        <UserPlus className="h-4 w-4 mr-2" /> {t('actions.addSupervisor')}
                     </Button>
                </div>

                <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)}>
                    <div className="p-6">
                        <h2 className="text-xl font-bold mb-4">{t('actions.addSupervisor')}</h2>
                        <AddSupervisorForm activityId={activity.id} onClose={() => setIsAddOpen(false)} t={t} />
                    </div>
                </Modal>

                {activity.supervisors && activity.supervisors.length > 0 ? (
                    <div className="divide-y divide-gray-200 dark:divide-gray-700">
                        {activity.supervisors.map((sup) => (
                            <div key={sup.id} className="flex items-center justify-between py-3">
                                <div>
                                    <p className="font-medium text-gray-900 dark:text-white">{sup.teacher?.fullName}</p>
                                    <p className="text-sm text-gray-500">{sup.role || 'Supervisor'}</p>
                                </div>
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="text-red-600 hover:bg-red-50 border-red-200"
                                    onClick={() => {
                                        if(confirm(t('common.confirmDelete'))) {
                                            removeSupervisor.mutate({ activityId: activity.id, teacherId: sup.teacherId })
                                        }
                                    }}
                                >
                                    <UserMinus className="h-4 w-4" />
                                </Button>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-gray-500 text-center py-4">{t('messages.noSupervisors') || "No supervisors assigned"}</p>
                )}
            </div>
        </Card>
    );
}

function AddSupervisorForm({ activityId, onClose, t }: { activityId: string, onClose: () => void, t: any }) {
    const isAr = useLocale().startsWith('ar');
    const addSupervisor = useAddSupervisor();
    const [selectedTeacher, setSelectedTeacher] = useState('');
    const [role, setRole] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if(!selectedTeacher) return;
        
        addSupervisor.mutateAsync({ 
            activityId, 
            data: { teacherId: selectedTeacher, role } 
        }).then(() => {
            onClose();
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('fields.teacher') || 'Teacher'}</label>
                <AsyncFilterCombobox
                  value={selectedTeacher}
                  placeholder={t('common.select') || 'Select...'}
                  searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
                  minChars={1}
                  loadOptions={(search) => searchTeacherOptions(search, isAr)}
                  resolveLabel={(id) => resolveTeacherLabel(id, isAr)}
                  onChange={setSelectedTeacher}
                />
            </div>
             <Input 
                label={t('fields.role') || 'Role'}
                value={role} 
                onChange={(e) => setRole(e.target.value)} 
                placeholder="e.g. Coach" 
             />
            <div className="flex justify-end pt-4 gap-2">
                 <Button type="button" variant="outline" onClick={onClose}>
                    {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={addSupervisor.isPending}>
                    {addSupervisor.isPending ? t('common.saving') : t('actions.addSupervisor')}
                </Button>
            </div>
        </form>
    );
}


function StudentsTab({ activity, t }: { activity: ActivityEntity; t: any }) {
    const unregisterStudent = useUnregisterStudent();
     const [isAddOpen, setIsAddOpen] = useState(false);

    return (
        <Card>
            <div className="p-6">
                <div className="flex flex-row items-center justify-between mb-6">
                    <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-white">{t('tabs.students')}</h3>
                    <Button size="sm" onClick={() => setIsAddOpen(true)}>
                        <UserPlus className="h-4 w-4 mr-2" /> {t('actions.registerStudent')}
                    </Button>
                </div>
                
                 <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)}>
                    <div className="p-6">
                        <h2 className="text-xl font-bold mb-4">{t('actions.registerStudent')}</h2>
                        <RegisterStudentForm activityId={activity.id} onClose={() => setIsAddOpen(false)} t={t} />
                    </div>
                </Modal>

                {activity.registrations && activity.registrations.length > 0 ? (
                     <div className="divide-y divide-gray-200 dark:divide-gray-700">
                        {activity.registrations.map((reg) => (
                            <div key={reg.id} className="flex items-center justify-between py-3">
                                <div>
                                    <p className="font-medium text-gray-900 dark:text-white">{reg.student?.user?.fullName}</p>
                                    <p className="text-sm text-gray-500">
                                        {reg.student?.gradeLevel?.name} - {reg.student?.class?.name}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Badge variant="light" color={reg.status === 'registered' ? 'success' : 'light'}>
                                        {reg.status}
                                    </Badge>
                                    <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="text-red-600 hover:bg-red-50 border-red-200"
                                         onClick={() => {
                                            if(confirm(t('common.confirmDelete'))) {
                                                unregisterStudent.mutate({ activityId: activity.id, studentId: reg.studentId })
                                            }
                                        }}
                                    >
                                        <UserMinus className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                     <p className="text-gray-500 text-center py-4">{t('messages.noStudents') || "No students registered"}</p>
                )}
            </div>
        </Card>
    );
}

function RegisterStudentForm({ activityId, onClose, t }: { activityId: string, onClose: () => void, t: any }) {
    const isAr = useLocale().startsWith('ar');
    const registerStudent = useRegisterStudent();
    const [selectedStudent, setSelectedStudent] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if(!selectedStudent) return;
        
        registerStudent.mutateAsync({ 
            activityId, 
            data: { studentId: selectedStudent } 
        }).then(() => {
            onClose();
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
             <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('fields.student') || 'Student'}</label>
                <AsyncFilterCombobox
                  value={selectedStudent}
                  placeholder={t('common.select') || 'Select...'}
                  searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
                  minChars={1}
                  loadOptions={(search) => searchStudentOptions(search, isAr)}
                  resolveLabel={(id) => resolveStudentLabel(id, isAr)}
                  onChange={setSelectedStudent}
                />
            </div>
            <div className="flex justify-end pt-4 gap-2">
                  <Button type="button" variant="outline" onClick={onClose}>
                    {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={registerStudent.isPending}>
                    {registerStudent.isPending ? t('common.saving') : t('actions.registerStudent')}
                </Button>
            </div>
        </form>
    );
}
