'use client';

import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, Plus, Route, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { SearchableCombobox, type ComboboxOption } from '@/components/ui/searchable-combobox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { createRouteSchema, RouteFormValues } from '../../schemas/route-schema';
import { useCreateRoute, useUpdateRoute, useBusList } from '@/lib/api/hooks/use-transport';
import { useTeachers } from '@/lib/api/hooks/use-teachers';
import { CreateRouteDto, RouteEntity } from '@/types/transport';
import { TeacherEntity } from '@/types/teachers';

interface RouteFormProps {
  initialData?: RouteEntity;
  isEdit?: boolean;
}

const NONE_OPTION_VALUE = '__none__';

export function RouteForm({ initialData, isEdit = false }: RouteFormProps) {
  const t = useTranslations('transport');
  const locale = useLocale();
  const router = useRouter();
  const common = useTranslations('common');

  const createRoute = useCreateRoute();
  const updateRoute = useUpdateRoute();

  const { data: buses } = useBusList();
  const { data: teachers, isLoading: isTeachersLoading } = useTeachers({ page: 1, limit: 100 });

  const busOptions = Array.isArray(buses?.data) ? buses.data : [];
  const teacherOptions = Array.isArray((teachers as any)?.data)
    ? ((teachers as any).data as TeacherEntity[])
    : [];

  const form = useForm<RouteFormValues>({
    resolver: zodResolver(createRouteSchema(t)),
    defaultValues: {
      name: initialData?.name || '',
      direction: 'INBOUND',
      defaultBusId: initialData?.busId || '',
      defaultDriverId: '',
      stops: [
        {
          name: initialData?.startPoint || '',
          order: 1,
          expectedTimeOffset: 0,
          location: { lat: 0, lng: 0 },
          studentIds: [],
        },
        {
          name: initialData?.endPoint || '',
          order: 2,
          expectedTimeOffset: initialData?.estimatedTime || 30,
          location: { lat: 0, lng: 0 },
          studentIds: [],
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'stops',
  });

  const isSubmitting = createRoute.isPending || updateRoute.isPending;
  const isRtl = locale.startsWith('ar');
  const driverComboboxOptions = teacherOptions.map<ComboboxOption>((teacher) => ({
    value: teacher.userId,
    label: isRtl
      ? teacher.users?.nameAr || teacher.users?.fullName || teacher.id
      : teacher.users?.fullName || teacher.users?.nameAr || teacher.id,
    description: teacher.users?.email || teacher.users?.phone || undefined,
  }));

  const onSubmit = async (data: RouteFormValues) => {
    try {
      const stops = Array.isArray(data.stops) ? data.stops : [];
      const orderedStops = [...stops].sort((a, b) => Number(a.order) - Number(b.order));
      const firstStop = orderedStops[0];
      const lastStop = orderedStops[orderedStops.length - 1];
      const estimatedTime = Math.max(
        0,
        ...orderedStops.map((stop) => Number(stop.expectedTimeOffset || 0)),
      );

      const payload: CreateRouteDto = {
        name: String(data.name || '').trim(),
        busId: data.defaultBusId ? String(data.defaultBusId) : undefined,
        startPoint: firstStop?.name ? String(firstStop.name).trim() : undefined,
        endPoint: lastStop?.name ? String(lastStop.name).trim() : undefined,
        estimatedTime,
      };

      if (isEdit && initialData) {
        await updateRoute.mutateAsync({ id: initialData.id, data: payload });
        toast.success(t('messages.updateRouteSuccess'));
      } else {
        await createRoute.mutateAsync(payload);
        toast.success(t('messages.createRouteSuccess'));
      }

      router.back();
    } catch (error) {
      console.error('Failed to save route:', error);
      toast.error(t('errors.createError'));
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card className="border-border-strong bg-surface-secondary shadow-sm">
          <CardHeader className="border-b border-border-light bg-surface-tertiary">
            <CardTitle className="flex items-center gap-3 text-xl text-text-primary">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Route className="h-5 w-5" />
              </span>
              {isEdit ? t('routes.edit') : t('routes.add')}
            </CardTitle>
            <CardDescription>{t('routes.description')}</CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('routes.fields.name')}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder={t('routes.placeholders.routeName')}
                        className="h-11"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="direction"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('routes.fields.direction')}</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-11">
                          <SelectValue placeholder={t('routes.placeholders.direction')} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="INBOUND">{t('routes.directions.inbound')}</SelectItem>
                        <SelectItem value="OUTBOUND">{t('routes.directions.outbound')}</SelectItem>
                        <SelectItem value="ACTIVITY">{t('routes.directions.activity')}</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="defaultBusId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('routes.fields.defaultBus')}</FormLabel>
                    <Select
                      onValueChange={(value) =>
                        field.onChange(value === NONE_OPTION_VALUE ? '' : value)
                      }
                      value={field.value || NONE_OPTION_VALUE}
                    >
                      <FormControl>
                        <SelectTrigger className="h-11">
                          <SelectValue placeholder={t('routes.placeholders.defaultBus')} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE_OPTION_VALUE}>
                          {t('routes.placeholders.defaultBus')}
                        </SelectItem>
                        {busOptions.map((bus) => (
                          <SelectItem key={bus.id} value={bus.id}>
                            {bus.busNumber}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="defaultDriverId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('routes.fields.defaultDriver')}</FormLabel>
                    <FormControl>
                      <SearchableCombobox
                        value={field.value}
                        options={driverComboboxOptions}
                        placeholder={t('routes.placeholders.defaultDriver')}
                        searchPlaceholder={`${common('actions.search')}...`}
                        emptyText={common('messages.noData')}
                        loadingText={common('messages.loading')}
                        loading={isTeachersLoading}
                        allowClear
                        onChange={(value) => field.onChange(value)}
                        className="w-full"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border-strong bg-surface-secondary shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between border-b border-border-light bg-surface-tertiary">
            <div className="space-y-1">
              <CardTitle className="text-lg text-text-primary">{t('routes.fields.stops')}</CardTitle>
              <CardDescription>{t('routes.stopsDescription')}</CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              className="border-border-strong bg-surface-primary text-text-primary hover:bg-surface-tertiary"
              onClick={() =>
                append({
                  name: '',
                  order: fields.length + 1,
                  expectedTimeOffset: 0,
                  location: { lat: 0, lng: 0 },
                  studentIds: [],
                })
              }
            >
              <Plus className="me-2 h-4 w-4" />
              {t('routes.actions.addStop')}
            </Button>
          </CardHeader>
          <CardContent className="space-y-4 pt-6">
            {fields.map((item, index) => (
              <div
                key={item.id}
                className="rounded-2xl border border-border-strong bg-surface-tertiary p-4 shadow-sm"
              >
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-text-primary">
                    {t('routes.fields.stops')} #{index + 1}
                  </h3>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-error-500 hover:bg-error-500/10 hover:text-error-600"
                    onClick={() => remove(index)}
                    disabled={fields.length <= 2}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-[120px_minmax(0,1fr)_180px]">
                  <FormField
                    control={form.control}
                    name={`stops.${index}.order`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('routes.fields.order')}</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            {...field}
                            className="h-11"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name={`stops.${index}.name`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('routes.fields.stopName')}</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder={t('routes.placeholders.stopName')}
                            className="h-11"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name={`stops.${index}.expectedTimeOffset`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('routes.fields.offset')}</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            {...field}
                            placeholder={t('routes.placeholders.offset')}
                            className="h-11"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            ))}

            {form.formState.errors.stops && (
              <p className="text-sm font-medium text-destructive">
                {form.formState.errors.stops.message}
              </p>
            )}
          </CardContent>
        </Card>

        <div className="form-actions">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
            className="border-border-strong bg-surface-primary text-text-primary hover:bg-surface-tertiary"
            disabled={isSubmitting}
          >
            {t('routes.actions.cancel')}
          </Button>
          <Button type="submit" disabled={isSubmitting} className="min-w-36">
            {isSubmitting && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
            {isSubmitting ? t('routes.actions.saving') : t('routes.actions.save')}
          </Button>
        </div>
      </form>
    </Form>
  );
}





