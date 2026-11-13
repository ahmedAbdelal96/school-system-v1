
import React from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge/Badge';
import { useTranslations } from 'next-intl';
import { ChildGrade, ChildGradesSummary } from '@/types/parents';
import { format } from 'date-fns';

interface SubjectGradesAccordionProps {
  summary: ChildGradesSummary;
  grades: ChildGrade[];
}

export function SubjectGradesList({ summary, grades }: SubjectGradesAccordionProps) {
  const t = useTranslations('parents');

  // Group grades by subject for detail view if needed, 
  // but simpler first pass might just list recent grades or group by subject from summary
  
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-bold text-text-primary">{t('subjectPerformance')}</h3>
      
      <Accordion type="single" collapsible className="w-full">
        {summary.bySubject.map((subject) => {
            const subjectGrades = grades.filter(g => g.subjectName === subject.subjectName); // Assuming IDs match or Names match
            
            return (
                <AccordionItem key={subject.subjectId} value={subject.subjectId} className="border rounded-lg mb-2 px-4 shadow-sm bg-white">
                    <AccordionTrigger className="hover:no-underline py-4">
                        <div className="flex flex-1 items-center justify-between mr-4">
                            <div className="text-left">
                                <p className="font-semibold text-text-primary">{subject.subjectName}</p>
                                <p className="text-xs text-text-muted">{subject.gradesCount} {t('assessments')}</p>
                            </div>
                            <div className="text-right">
                                <span className={`text-lg font-bold ${
                                    subject.averagePercentage >= 90 ? 'text-success-600' :
                                    subject.averagePercentage >= 75 ? 'text-primary-600' :
                                    subject.averagePercentage >= 50 ? 'text-warning-600' : 'text-error-600'
                                }`}>
                                    {subject.averagePercentage}%
                                </span>
                            </div>
                        </div>
                    </AccordionTrigger>
                    <AccordionContent>
                        <div className="space-y-2 py-2">
                             {subjectGrades.length > 0 ? (
                                subjectGrades.map((grade) => (
                                    <div key={grade.id} className="flex justify-between items-center p-3 bg-surface-secondary rounded-md">
                                        <div>
                                            <p className="font-medium text-sm text-text-primary">{grade.examName || grade.examType}</p>
                                            <p className="text-xs text-text-muted">{format(new Date(grade.date), 'dd MMM yyyy')}</p>
                                        </div>
                                         <div className="flex items-center gap-3">
                                            <span className="text-sm font-bold text-text-primary">
                                                {grade.score} / {grade.maxScore}
                                            </span>
                                            <Badge variant="solid" size="sm" color={
                                                 grade.percentage >= 90 ? 'success' :
                                                 grade.percentage >= 75 ? 'primary' :
                                                 grade.percentage >= 50 ? 'warning' : 'error'
                                            }>
                                                {grade.gradeLabel || grade.percentage + '%'}
                                            </Badge>
                                        </div>
                                    </div>
                                ))
                             ) : (
                                 <p className="text-center text-text-muted py-2">{t('noGradesFound')}</p>
                             )}
                        </div>
                    </AccordionContent>
                </AccordionItem>
            );
        })}
      </Accordion>
    </div>
  );
}
