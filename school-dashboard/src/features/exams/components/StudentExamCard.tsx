'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Calendar, Clock, MapPin, CheckCircle, AlertCircle, FileText } from 'lucide-react';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import Badge from '@/components/ui/badge/Badge';
import Button from '@/components/ui/button/Button';
import { ExamEntity, ExamType } from '@/types/exam';
import { formatExamDateTime } from '../utils/helpers';
import { EXAM_TYPE_COLORS } from '../constants';

interface StudentExamCardProps {
  exam: ExamEntity;
  variant?: 'upcoming' | 'completed' | 'history';
  onView?: (id: string) => void;
}

export function StudentExamCard({ exam, variant = 'upcoming', onView }: StudentExamCardProps) {
  const t = useTranslations('exams');
  
  const typeStyle = EXAM_TYPE_COLORS[exam.examType] || { bg: 'bg-gray-100', text: 'text-gray-700', icon: '📝' };

  const getDaysRemaining = (dateStr: string) => {
    const today = new Date();
    const examDate = new Date(dateStr);
    const diffTime = examDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const daysRemaining = getDaysRemaining(exam.examDate as string);
  const isToday = daysRemaining === 0;
  const isUrgent = daysRemaining > 0 && daysRemaining <= 3;

  return (
    <Card className="overflow-hidden hover:shadow-md transition-shadow">
      <div className={`h-2 w-full ${isToday ? 'bg-red-500' : isUrgent ? 'bg-yellow-500' : 'bg-primary-500'}`} />
      
      <CardHeader className="pb-3 flex flex-row justify-between items-start space-y-0">
        <div className="flex gap-3">
          <div className={`p-2.5 rounded-xl h-12 w-12 flex items-center justify-center text-xl shrink-0 ${typeStyle.bg}`}>
            {typeStyle.icon}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-lg text-gray-900 line-clamp-1">{exam.subjectName}</h3>
              {isToday && (
                <span className="text-[10px] font-bold uppercase tracking-wider bg-red-100 text-red-700 px-2 py-0.5 rounded-full">
                  {t('student.today')}
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500 font-medium">{exam.name}</p>
          </div>
        </div>
        
        <Badge variant="light" color={isToday ? "error" : isUrgent ? "warning" : "light"}>
            {daysRemaining > 0 
                ? t('student.daysLeft', { count: daysRemaining }) 
                : daysRemaining === 0 
                    ? t('student.today') 
                    : t('student.completed')}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-3 pb-3">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-2 text-gray-600">
            <Calendar className="w-4 h-4 text-gray-400" />
            <span>{new Date(exam.examDate).toLocaleDateString()}</span>
          </div>
          <div className="flex items-center gap-2 text-gray-600">
            <Clock className="w-4 h-4 text-gray-400" />
            <span>{exam.startTime.slice(0, 5)} ({exam.duration}m)</span>
          </div>
          <div className="flex items-center gap-2 text-gray-600">
             <MapPin className="w-4 h-4 text-gray-400" />
             <span className="truncate">{exam.room || t('form.roomPlaceholder')}</span>
          </div>
          <div className="flex items-center gap-2 text-gray-600">
              <FileText className="w-4 h-4 text-gray-400" />
              <span>{exam.totalMarks} {t('table.marks')}</span>
          </div>
        </div>

        {exam.instructions && variant === 'upcoming' && (
           <div className="mt-3 bg-blue-50 text-blue-700 text-xs p-2.5 rounded-lg flex gap-2 items-start">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="line-clamp-2">{exam.instructions}</p>
           </div>
        )}
      </CardContent>

      <CardFooter className="pt-2 border-t bg-gray-50/50">
        <Button 
            variant="outline" 
            className="w-full text-primary hover:text-primary-700 hover:bg-primary-50 border-primary/20"
            onClick={() => onView?.(exam.id)}
        >
            {variant === 'upcoming' ? t('actions.viewDetails') : t('results.viewResult')}
        </Button>
      </CardFooter>
    </Card>
  );
}
