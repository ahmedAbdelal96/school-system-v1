/**
 * Student Homework List Page
 * 
 * Main page for students to view their assigned homework.
 * Features tabs for different homework states (all, upcoming, overdue, completed).
 * 
 * @page
 */

'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useParams, useRouter } from 'next/navigation';
import {
  useStudentHomework,
  useUpcomingHomework,
  useOverdueHomework,
} from '@/lib/api/hooks/use-homework';
import { HomeworkCard } from '@/features/homework/components/HomeworkCard';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, BookOpen } from 'lucide-react';

export default function StudentHomeworkPage() {
  const t = useTranslations('homework');
  const router = useRouter();
  const params = useParams();
  const locale = params.locale as string;

  // Get current user's student ID (in real app, from auth context)
  // For now, we'll use a placeholder
  const studentId = 'current-student-id'; // TODO: Get from auth context

  const [activeTab, setActiveTab] = useState('all');

  // Fetch data based on active tab
  const { data: allHomework, isLoading: allLoading } = useStudentHomework(studentId);
  const { data: upcomingHomework, isLoading: upcomingLoading } =
    useUpcomingHomework(studentId);
  const { data: overdueHomework, isLoading: overdueLoading } =
    useOverdueHomework(studentId);
  const allHomeworkList = allHomework?.data || [];
  const upcomingHomeworkList = upcomingHomework?.data || [];
  const overdueHomeworkList = overdueHomework?.data || [];

  const isLoading = allLoading || upcomingLoading || overdueLoading;

  const handleViewHomework = (id: string) => {
    router.push(`/${locale}/student/homework/${id}`);
  };

  const renderHomeworkList = (homework: any[] | undefined, loading: boolean) => {
    if (loading) {
      return (
        <div className="flex justify-center items-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      );
    }

    if (!homework || homework.length === 0) {
      return (
        <Card>
          <CardContent className="py-12 text-center">
            <BookOpen className="h-12 w-12 text-text-muted mx-auto mb-4" />
            <p className="text-text-muted">{t('messages.noHomework')}</p>
          </CardContent>
        </Card>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {homework.map((hw) => (
          <HomeworkCard
            key={hw.id}
            homework={hw}
            onView={handleViewHomework}
            userRole="student"
            showActions={true}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-text-primary">{t('titles.myHomework')}</h1>
        <p className="text-text-muted mt-1">
          View and submit your homework assignments
        </p>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4 max-w-md">
          <TabsTrigger value="all">{t('tabs.all')}</TabsTrigger>
          <TabsTrigger value="upcoming">
            {t('tabs.upcoming')}
            {upcomingHomeworkList.length > 0 && (
              <span className="ml-2 bg-primary text-white text-xs rounded-full px-2 py-0.5">
                {upcomingHomeworkList.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="overdue">
            {t('tabs.overdue')}
            {overdueHomeworkList.length > 0 && (
              <span className="ml-2 bg-error-600 text-white text-xs rounded-full px-2 py-0.5">
                {overdueHomeworkList.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="completed">{t('tabs.completed')}</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-6">
          {renderHomeworkList(allHomeworkList, allLoading)}
        </TabsContent>

        <TabsContent value="upcoming" className="mt-6">
          {renderHomeworkList(upcomingHomeworkList, upcomingLoading)}
        </TabsContent>

        <TabsContent value="overdue" className="mt-6">
          {renderHomeworkList(overdueHomeworkList, overdueLoading)}
        </TabsContent>

        <TabsContent value="completed" className="mt-6">
          {/* Filter completed from all homework */}
          {renderHomeworkList(
            allHomeworkList.filter((hw) => hw.submissions && hw.submissions.length > 0),
            allLoading,
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
