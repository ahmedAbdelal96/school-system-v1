'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { createBusSchema, BusFormValues } from '../../schemas/bus-schema';
import { useCreateBus, useUpdateBus } from '@/lib/api/hooks/use-transport';
import { BusEntity, CreateBusDto } from '@/types/transport';
import { mapContractFieldErrors, normalizeErrorMessages } from '@/shared/forms/api-form-error-mapper';

interface BusFormProps {
  initialData?: BusEntity;
  isEdit?: boolean;
}

export function BusForm({ initialData, isEdit = false }: BusFormProps) {
  const t = useTranslations('transport');
  const router = useRouter();

  const createBus = useCreateBus();
  const updateBus = useUpdateBus();

  const form = useForm<BusFormValues>({
    resolver: zodResolver(createBusSchema(t)),
    defaultValues: {
      busNumber: initialData?.busNumber || '',
      plateNumber: initialData?.plateNumber || '',
      model: initialData?.model || '',
      capacity: initialData?.capacity ?? 30,
      status: initialData?.status || 'Active',
      busDriverId: initialData?.busDriverId || '',
      year: initialData?.year ?? undefined,
    },
  });

  const { setError, setFocus } = form;

  const onSubmit = async (data: BusFormValues) => {
    try {
      const payload: CreateBusDto = {
        busNumber: String(data.busNumber || '').trim(),
        plateNumber: String(data.plateNumber || '').trim(),
        model: data.model ? String(data.model).trim() : undefined,
        capacity: Number(data.capacity),
        status: data.status,
        busDriverId: data.busDriverId || undefined,
        year: data.year ? Number(data.year) : undefined,
      };

      if (isEdit && initialData) {
        await updateBus.mutateAsync({ id: initialData.id, data: payload });
        toast.success(t('buses.edit'));
      } else {
        await createBus.mutateAsync(payload);
        toast.success(t('buses.add'));
      }
      router.back();
    } catch (error) {
      console.error('Failed to save bus:', error);
      const messages = normalizeErrorMessages(error);
      const normalized = messages.join(' ').toLowerCase();

      if (normalized.includes('bus with number') && normalized.includes('already exists')) {
        setError('busNumber', {
          type: 'manual',
          message: messages[0],
        });
        setFocus('busNumber');
        return;
      }

      const mapped = mapContractFieldErrors(
        error,
        setError,
        [
          {
            field: 'busNumber',
            match: (msg) => msg.includes('busnumber') && msg.includes('should not be empty'),
            message: t('validation.busNumberRequired'),
          },
          {
            field: 'plateNumber',
            match: (msg) => msg.includes('platenumber') && msg.includes('should not be empty'),
            message: t('validation.plateNumberRequired'),
          },
          {
            field: 'capacity',
            match: (msg) => msg.includes('capacity') && (msg.includes('must not be less than') || msg.includes('must be')),
            message: t('validation.capacityMin'),
          },
          {
            field: 'status',
            match: (msg) => msg.includes('status') && (msg.includes('must be one of') || msg.includes('enum')),
            message: t('validation.statusRequired'),
          },
        ],
      );

      if (!mapped) {
        toast.error(isEdit ? t('errors.updateError') : t('errors.createError'));
      }
    }
  };

  const isSubmitting = createBus.isPending || updateBus.isPending;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isEdit ? t('buses.edit') : t('buses.add')}</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Plate Number */}
              <FormField
                control={form.control}
                name="plateNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('buses.fields.plateNumber')}</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="ABC-123" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Bus Number */}
              <FormField
                control={form.control}
                name="busNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('buses.fields.busNumber')}</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Bus #01" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Capacity */}
              <FormField
                control={form.control}
                name="capacity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('buses.fields.capacity')}</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        {...field}
                        onChange={(e) => field.onChange(e.target.valueAsNumber)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Status */}
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('buses.fields.status')}</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Active">
                          {t('buses.status.active')}
                        </SelectItem>
                        <SelectItem value="Maintenance">
                          {t('buses.status.maintenance')}
                        </SelectItem>
                        <SelectItem value="Inactive">
                          {t('buses.status.inactive')}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="form-actions">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : 'Save Bus'}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

