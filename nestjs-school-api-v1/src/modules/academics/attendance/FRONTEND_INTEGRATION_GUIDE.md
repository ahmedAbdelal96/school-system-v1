# 📱 Attendance Module - Complete Frontend Integration Guide

**For**: Frontend Developers (React, Vue, Angular, React Native)
**Status**: Production Ready ✅
**Version**: 2.0 (with WebSocket Support)
**Last Updated**: 2026-01-06

---

## 📋 Table of Contents

1. [Quick Start](#quick-start)
2. [TypeScript Interfaces](#typescript-interfaces)
3. [REST API Integration](#rest-api-integration)
4. [WebSocket Integration](#websocket-integration)
5. [React Examples](#react-examples)
6. [Vue Examples](#vue-examples)
7. [React Native Examples](#react-native-examples)
8. [State Management](#state-management)
9. [Error Handling](#error-handling)
10. [Best Practices](#best-practices)

---

## 🚀 Quick Start

### **Installation**

```bash
# REST API client
npm install axios

# WebSocket client
npm install socket.io-client

# TypeScript types (optional)
npm install @types/socket.io-client --save-dev
```

### **Environment Variables**

```env
REACT_APP_API_URL=http://localhost:3000
REACT_APP_WS_URL=ws://localhost:3000
REACT_APP_AUTH_TOKEN=your-jwt-token
```

---

## 📘 TypeScript Interfaces

### **Complete Type Definitions**

```typescript
// ============================================================================
// ENUMS
// ============================================================================

export enum AttendanceEventType {
  CheckIn = 'CheckIn',
  CheckOut = 'CheckOut',
}

export enum AttendanceLocationType {
  Bus = 'Bus',
  SchoolGate = 'SchoolGate',
  Building = 'Building',
  Class = 'Class',
  Cafeteria = 'Cafeteria',
  Library = 'Library',
  Playground = 'Playground',
  Other = 'Other',
}

export enum RecordingMethod {
  NFC = 'NFC',
  QR = 'QR',
  Manual = 'Manual',
  Biometric = 'Biometric',
}

export enum AttendanceStatus {
  Present = 'Present',
  Absent = 'Absent',
  Late = 'Late',
  Excused = 'Excused',
  Boarded = 'Boarded',
  Left = 'Left',
}

// ============================================================================
// ENTITIES
// ============================================================================

export interface AttendanceRecord {
  id: string;
  sessionId: string;
  studentId: string;
  schoolId: string;
  eventType: AttendanceEventType;
  timestamp: string; // ISO 8601
  locationType?: AttendanceLocationType;
  locationId?: string;
  locationName?: string;
  method: RecordingMethod;
  deviceId?: string;
  recordedBy?: string;
  status?: AttendanceStatus;
  isDeleted: boolean;
  deletedAt?: string;
  deletedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LocationStat {
  locationType: AttendanceLocationType;
  count: number;
}

export interface DashboardData {
  locationStats: LocationStat[];
  activeSessions: number;
  todayCheckIns: number;
  todayCheckOuts: number;
}

export interface StudentCurrentLocation {
  id: string;
  sessionId: string;
  studentId: string;
  locationType: AttendanceLocationType;
  locationId?: string;
  timestamp: string;
  isActive: boolean;
}

// ============================================================================
// DTOs (Data Transfer Objects)
// ============================================================================

export interface CheckInDto {
  studentId: string;
  schoolId: string;
  locationType?: AttendanceLocationType;
  locationId?: string;
  locationName?: string;
  method?: RecordingMethod;
  deviceId?: string;
  timestamp?: string;
}

export interface CheckOutDto {
  sessionId: string;
  studentId: string;
  schoolId: string;
  method?: RecordingMethod;
  deviceId?: string;
  timestamp?: string;
}

export interface QueryAttendanceDto {
  schoolId?: string;
  studentId?: string;
  locationType?: AttendanceLocationType;
  locationId?: string;
  eventType?: AttendanceEventType;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
  sortBy?: 'timestamp' | 'createdAt' | 'studentId' | 'locationType';
  sortOrder?: 'asc' | 'desc';
  includeDeleted?: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ============================================================================
// WEBSOCKET EVENTS
// ============================================================================

export interface WebSocketCheckInEvent {
  event: 'check-in';
  attendance: {
    id: string;
    sessionId: string;
    studentId: string;
    locationType?: AttendanceLocationType;
    locationId?: string;
    timestamp: string;
    method: RecordingMethod;
  };
  timestamp: string;
}

export interface WebSocketCheckOutEvent {
  event: 'check-out';
  attendance: {
    id: string;
    sessionId: string;
    studentId: string;
    locationType?: AttendanceLocationType;
    timestamp: string;
  };
  timestamp: string;
}

export interface WebSocketLocationStatsEvent {
  schoolId: string;
  locationStats: LocationStat[];
  timestamp: string;
}

export interface WebSocketDashboardRefreshEvent {
  schoolId: string;
  timestamp: string;
}
```

---

## 🌐 REST API Integration

### **API Client Setup**

```typescript
// services/attendance-api.service.ts
import axios, { AxiosInstance } from 'axios';

export class AttendanceApiService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3000',
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Add auth token interceptor
    this.api.interceptors.request.use((config) => {
      const token = localStorage.getItem('authToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    // Add error interceptor
    this.api.interceptors.response.use(
      (response) => response,
      (error) => {
        // Handle 401 Unauthorized
        if (error.response?.status === 401) {
          // Redirect to login
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    );
  }

  // =========================================================================
  // CHECK-IN / CHECK-OUT
  // =========================================================================

  async checkIn(dto: CheckInDto): Promise<AttendanceRecord> {
    const response = await this.api.post('/attendance/check-in', dto);
    return response.data;
  }

  async checkOut(dto: CheckOutDto): Promise<AttendanceRecord> {
    const response = await this.api.post('/attendance/check-out', dto);
    return response.data;
  }

  async bulkCheckIn(records: CheckInDto[]): Promise<AttendanceRecord[]> {
    const response = await this.api.post('/attendance/bulk/check-in', {
      records,
    });
    return response.data;
  }

  // =========================================================================
  // QUERIES
  // =========================================================================

  async findAll(
    query: QueryAttendanceDto
  ): Promise<PaginatedResponse<AttendanceRecord>> {
    const response = await this.api.get('/attendance', { params: query });
    return response.data;
  }

  async findOne(id: string): Promise<AttendanceRecord> {
    const response = await this.api.get(`/attendance/${id}`);
    return response.data;
  }

  async getStudentCurrentLocation(
    studentId: string,
    schoolId: string
  ): Promise<StudentCurrentLocation | null> {
    const response = await this.api.get(
      `/attendance/student/${studentId}/current`,
      { params: { schoolId } }
    );
    return response.data;
  }

  async getActiveSessions(
    schoolId: string,
    locationType?: AttendanceLocationType
  ): Promise<AttendanceRecord[]> {
    const response = await this.api.get(
      `/attendance/school/${schoolId}/active`,
      { params: { locationType } }
    );
    return response.data;
  }

  async getDashboardData(schoolId: string): Promise<DashboardData> {
    const response = await this.api.get(
      `/attendance/school/${schoolId}/dashboard`
    );
    return response.data;
  }

  // =========================================================================
  // UPDATES / DELETES
  // =========================================================================

  async update(
    id: string,
    updates: Partial<AttendanceRecord>
  ): Promise<AttendanceRecord> {
    const response = await this.api.patch(`/attendance/${id}`, updates);
    return response.data;
  }

  async softDelete(id: string): Promise<void> {
    await this.api.delete(`/attendance/${id}`);
  }

  async restore(id: string): Promise<AttendanceRecord> {
    const response = await this.api.post(`/attendance/${id}/restore`);
    return response.data;
  }

  async hardDelete(id: string): Promise<void> {
    await this.api.delete(`/attendance/${id}/hard`);
  }
}

// Export singleton instance
export const attendanceApi = new AttendanceApiService();
```

---

## 🔌 WebSocket Integration

### **WebSocket Client Setup**

```typescript
// services/attendance-websocket.service.ts
import io, { Socket } from 'socket.io-client';

export class AttendanceWebSocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  constructor() {}

  /**
   * Connect to WebSocket server
   */
  connect(schoolId: string, token: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const wsUrl = process.env.REACT_APP_WS_URL || 'ws://localhost:3000';

      this.socket = io(`${wsUrl}/attendance`, {
        transports: ['websocket', 'polling'],
        auth: { token },
        query: { schoolId },
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: 1000,
      });

      // Connection success
      this.socket.on('connection:success', (data) => {
        console.log('✅ WebSocket connected:', data);
        this.reconnectAttempts = 0;
        resolve();
      });

      // Connection error
      this.socket.on('connect_error', (error) => {
        console.error('❌ WebSocket connection error:', error);
        this.reconnectAttempts++;

        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
          reject(new Error('Max reconnection attempts reached'));
        }
      });

      // Disconnection
      this.socket.on('disconnect', (reason) => {
        console.log('👋 WebSocket disconnected:', reason);
      });

      // Reconnection
      this.socket.on('reconnect', (attemptNumber) => {
        console.log('🔄 WebSocket reconnected after', attemptNumber, 'attempts');
      });
    });
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  // =========================================================================
  // SUBSCRIPTIONS
  // =========================================================================

  /**
   * Subscribe to school-level events
   */
  subscribeToSchool(schoolId: string, callback: (data: DashboardData) => void) {
    if (!this.socket) {
      throw new Error('Socket not connected');
    }

    // Subscribe
    this.socket.emit('school:subscribe', { schoolId });

    // Listen for subscription confirmation
    this.socket.on('school:subscribed', (data) => {
      console.log('📢 Subscribed to school:', data);
    });

    // Listen for initial data
    this.socket.on('school:initial-data', callback);
  }

  /**
   * Subscribe to class-level events
   */
  subscribeToClass(
    classId: string,
    callback: (data: {
      classId: string;
      activeStudents: number;
      students: AttendanceRecord[];
    }) => void
  ) {
    if (!this.socket) {
      throw new Error('Socket not connected');
    }

    this.socket.emit('class:subscribe', { classId });

    this.socket.on('class:subscribed', (data) => {
      console.log('📢 Subscribed to class:', data);
    });

    this.socket.on('class:initial-data', callback);
  }

  /**
   * Subscribe to student-level events
   */
  subscribeToStudent(
    studentId: string,
    callback: (data: {
      studentId: string;
      currentLocation: StudentCurrentLocation | null;
      isCheckedIn: boolean;
    }) => void
  ) {
    if (!this.socket) {
      throw new Error('Socket not connected');
    }

    this.socket.emit('student:subscribe', { studentId });

    this.socket.on('student:subscribed', (data) => {
      console.log('📢 Subscribed to student:', data);
    });

    this.socket.on('student:initial-data', callback);
  }

  /**
   * Unsubscribe from a room
   */
  unsubscribe(room: string) {
    if (!this.socket) return;

    this.socket.emit('unsubscribe', { room });

    this.socket.on('unsubscribed', (data) => {
      console.log('👋 Unsubscribed from:', data.room);
    });
  }

  // =========================================================================
  // EVENT LISTENERS
  // =========================================================================

  /**
   * Listen for check-in events
   */
  onCheckIn(callback: (event: WebSocketCheckInEvent) => void) {
    if (!this.socket) return;
    this.socket.on('student:checked-in', callback);
  }

  /**
   * Listen for check-out events
   */
  onCheckOut(callback: (event: WebSocketCheckOutEvent) => void) {
    if (!this.socket) return;
    this.socket.on('student:checked-out', callback);
  }

  /**
   * Listen for location stats updates
   */
  onLocationStatsUpdate(callback: (event: WebSocketLocationStatsEvent) => void) {
    if (!this.socket) return;
    this.socket.on('location:stats-updated', callback);
  }

  /**
   * Listen for dashboard refresh events
   */
  onDashboardRefresh(callback: (event: WebSocketDashboardRefreshEvent) => void) {
    if (!this.socket) return;
    this.socket.on('dashboard:refresh', callback);
  }

  /**
   * Remove event listener
   */
  off(event: string, callback?: Function) {
    if (!this.socket) return;
    if (callback) {
      this.socket.off(event, callback as any);
    } else {
      this.socket.off(event);
    }
  }

  // =========================================================================
  // REQUEST METHODS
  // =========================================================================

  /**
   * Request dashboard data on-demand
   */
  requestDashboard(schoolId: string, callback: (data: DashboardData) => void) {
    if (!this.socket) {
      throw new Error('Socket not connected');
    }

    this.socket.emit('dashboard:request', { schoolId });
    this.socket.once('dashboard:data', callback);
  }
}

// Export singleton instance
export const attendanceWS = new AttendanceWebSocketService();
```

---

## ⚛️ React Examples

### **Example 1: Admin Dashboard with Real-Time Updates**

```typescript
// components/AdminDashboard.tsx
import React, { useEffect, useState } from 'react';
import { attendanceApi } from '../services/attendance-api.service';
import { attendanceWS } from '../services/attendance-websocket.service';
import { DashboardData, LocationStat } from '../types/attendance.types';

export const AdminDashboard: React.FC = () => {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const schoolId = 'your-school-id'; // From auth context
  const token = localStorage.getItem('authToken')!;

  useEffect(() => {
    let mounted = true;

    const initializeDashboard = async () => {
      try {
        // 1. Fetch initial data via REST API
        const data = await attendanceApi.getDashboardData(schoolId);
        if (mounted) {
          setDashboard(data);
          setLoading(false);
        }

        // 2. Connect to WebSocket for real-time updates
        await attendanceWS.connect(schoolId, token);

        // 3. Subscribe to school events
        attendanceWS.subscribeToSchool(schoolId, (data) => {
          if (mounted) {
            console.log('📊 Received initial school data:', data);
            setDashboard(data);
          }
        });

        // 4. Listen for check-in events
        attendanceWS.onCheckIn((event) => {
          if (mounted) {
            console.log('✅ Student checked in:', event);
            // Optionally update UI immediately
            setDashboard((prev) => ({
              ...prev!,
              todayCheckIns: prev!.todayCheckIns + 1,
              activeSessions: prev!.activeSessions + 1,
            }));
          }
        });

        // 5. Listen for check-out events
        attendanceWS.onCheckOut((event) => {
          if (mounted) {
            console.log('👋 Student checked out:', event);
            setDashboard((prev) => ({
              ...prev!,
              todayCheckOuts: prev!.todayCheckOuts + 1,
              activeSessions: prev!.activeSessions - 1,
            }));
          }
        });

        // 6. Listen for location stats updates
        attendanceWS.onLocationStatsUpdate((event) => {
          if (mounted) {
            console.log('📍 Location stats updated:', event);
            setDashboard((prev) => ({
              ...prev!,
              locationStats: event.locationStats,
            }));
          }
        });

        // 7. Listen for dashboard refresh events
        attendanceWS.onDashboardRefresh(async (event) => {
          if (mounted) {
            console.log('🔄 Dashboard refresh triggered');
            const freshData = await attendanceApi.getDashboardData(schoolId);
            setDashboard(freshData);
          }
        });
      } catch (err: any) {
        if (mounted) {
          setError(err.message);
          setLoading(false);
        }
      }
    };

    initializeDashboard();

    // Cleanup on unmount
    return () => {
      mounted = false;
      attendanceWS.disconnect();
    };
  }, [schoolId, token]);

  if (loading) {
    return <div className="loading">Loading dashboard...</div>;
  }

  if (error) {
    return <div className="error">Error: {error}</div>;
  }

  if (!dashboard) {
    return <div>No data available</div>;
  }

  return (
    <div className="admin-dashboard">
      <h1>📊 Real-Time Attendance Dashboard</h1>

      {/* Stats Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <h3>Active Students</h3>
          <p className="stat-number">{dashboard.activeSessions}</p>
          <span className="stat-label">Currently at school</span>
        </div>

        <div className="stat-card">
          <h3>Today's Check-Ins</h3>
          <p className="stat-number">{dashboard.todayCheckIns}</p>
          <span className="stat-label">Students arrived</span>
        </div>

        <div className="stat-card">
          <h3>Today's Check-Outs</h3>
          <p className="stat-number">{dashboard.todayCheckOuts}</p>
          <span className="stat-label">Students left</span>
        </div>
      </div>

      {/* Location Breakdown */}
      <div className="location-breakdown">
        <h2>Students by Location</h2>
        <div className="location-list">
          {dashboard.locationStats.map((stat) => (
            <div key={stat.locationType} className="location-item">
              <div className="location-info">
                <span className="location-icon">
                  {getLocationIcon(stat.locationType)}
                </span>
                <span className="location-name">{stat.locationType}</span>
              </div>
              <span className="location-count">{stat.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Real-time indicator */}
      <div className="realtime-indicator">
        <span className="pulse"></span>
        <span>Live Updates</span>
      </div>
    </div>
  );
};

// Helper function
function getLocationIcon(locationType: string): string {
  const icons: Record<string, string> = {
    Bus: '🚌',
    SchoolGate: '🚪',
    Building: '🏢',
    Class: '📚',
    Cafeteria: '🍽️',
    Library: '📖',
    Playground: '🎮',
    Other: '📍',
  };
  return icons[locationType] || '📍';
}
```

### **Example 2: Check-In Form Component**

```typescript
// components/CheckInForm.tsx
import React, { useState } from 'react';
import { attendanceApi } from '../services/attendance-api.service';
import {
  CheckInDto,
  AttendanceLocationType,
  RecordingMethod,
} from '../types/attendance.types';

export const CheckInForm: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState<CheckInDto>({
    studentId: '',
    schoolId: 'your-school-id', // From auth context
    locationType: AttendanceLocationType.SchoolGate,
    method: RecordingMethod.Manual,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const result = await attendanceApi.checkIn(formData);
      console.log('✅ Check-in successful:', result);
      setSuccess(true);
      setFormData({ ...formData, studentId: '' }); // Reset student ID
    } catch (err: any) {
      console.error('❌ Check-in failed:', err);
      setError(
        err.response?.data?.message || 'Failed to check in. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="check-in-form">
      <h2>Student Check-In</h2>

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="studentId">Student ID *</label>
          <input
            id="studentId"
            type="text"
            value={formData.studentId}
            onChange={(e) =>
              setFormData({ ...formData, studentId: e.target.value })
            }
            placeholder="Enter student ID or scan card"
            required
            disabled={loading}
          />
        </div>

        <div className="form-group">
          <label htmlFor="locationType">Location *</label>
          <select
            id="locationType"
            value={formData.locationType}
            onChange={(e) =>
              setFormData({
                ...formData,
                locationType: e.target.value as AttendanceLocationType,
              })
            }
            disabled={loading}
          >
            <option value={AttendanceLocationType.Bus}>🚌 Bus</option>
            <option value={AttendanceLocationType.SchoolGate}>
              🚪 School Gate
            </option>
            <option value={AttendanceLocationType.Class}>📚 Class</option>
            <option value={AttendanceLocationType.Cafeteria}>
              🍽️ Cafeteria
            </option>
            <option value={AttendanceLocationType.Library}>📖 Library</option>
            <option value={AttendanceLocationType.Playground}>
              🎮 Playground
            </option>
          </select>
        </div>

        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? 'Checking In...' : 'Check In'}
        </button>
      </form>

      {success && (
        <div className="alert alert-success">
          ✅ Check-in successful! Session started.
        </div>
      )}

      {error && <div className="alert alert-error">❌ {error}</div>}
    </div>
  );
};
```

### **Example 3: Student Location Tracker (Parent App)**

```typescript
// components/StudentLocationTracker.tsx
import React, { useEffect, useState } from 'react';
import { attendanceApi } from '../services/attendance-api.service';
import { attendanceWS } from '../services/attendance-websocket.service';
import { StudentCurrentLocation } from '../types/attendance.types';

interface Props {
  studentId: string;
  schoolId: string;
}

export const StudentLocationTracker: React.FC<Props> = ({
  studentId,
  schoolId,
}) => {
  const [location, setLocation] = useState<StudentCurrentLocation | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const token = localStorage.getItem('authToken')!;

    const initialize = async () => {
      try {
        // Fetch initial location
        const currentLocation = await attendanceApi.getStudentCurrentLocation(
          studentId,
          schoolId
        );

        if (mounted) {
          setLocation(currentLocation);
          setLoading(false);
        }

        // Connect to WebSocket
        await attendanceWS.connect(schoolId, token);

        // Subscribe to student events
        attendanceWS.subscribeToStudent(studentId, (data) => {
          if (mounted) {
            console.log('📍 Student location updated:', data);
            setLocation(data.currentLocation);
          }
        });

        // Listen for check-in events
        attendanceWS.onCheckIn((event) => {
          if (event.attendance.studentId === studentId && mounted) {
            setLocation({
              id: event.attendance.id,
              sessionId: event.attendance.sessionId,
              studentId: event.attendance.studentId,
              locationType: event.attendance.locationType!,
              locationId: event.attendance.locationId,
              timestamp: event.attendance.timestamp,
              isActive: true,
            });
          }
        });

        // Listen for check-out events
        attendanceWS.onCheckOut((event) => {
          if (event.attendance.studentId === studentId && mounted) {
            setLocation(null); // Student checked out
          }
        });
      } catch (error) {
        console.error('Error initializing location tracker:', error);
        if (mounted) setLoading(false);
      }
    };

    initialize();

    return () => {
      mounted = false;
      attendanceWS.disconnect();
    };
  }, [studentId, schoolId]);

  if (loading) {
    return <div>Loading location...</div>;
  }

  return (
    <div className="student-location-tracker">
      <h3>📍 Current Location</h3>

      {location ? (
        <div className="location-card">
          <div className="location-status active">
            <span className="status-indicator"></span>
            <span>Checked In</span>
          </div>

          <div className="location-details">
            <p className="location-name">
              {getLocationIcon(location.locationType)}{' '}
              {location.locationType}
            </p>
            <p className="location-time">
              Since: {new Date(location.timestamp).toLocaleTimeString()}
            </p>
          </div>
        </div>
      ) : (
        <div className="location-card">
          <div className="location-status inactive">
            <span>Not Checked In</span>
          </div>
          <p className="location-message">
            Your child is currently not checked in at any location.
          </p>
        </div>
      )}
    </div>
  );
};

function getLocationIcon(locationType: string): string {
  const icons: Record<string, string> = {
    Bus: '🚌',
    SchoolGate: '🚪',
    Class: '📚',
    Cafeteria: '🍽️',
    Library: '📖',
    Playground: '🎮',
    Other: '📍',
  };
  return icons[locationType] || '📍';
}
```

---

## 🎭 Vue Examples

### **Example: Vue 3 Composition API Dashboard**

```vue
<!-- components/AdminDashboard.vue -->
<template>
  <div class="admin-dashboard">
    <h1>📊 Real-Time Attendance Dashboard</h1>

    <div v-if="loading" class="loading">Loading...</div>

    <div v-else-if="error" class="error">{{ error }}</div>

    <div v-else-if="dashboard" class="dashboard-content">
      <!-- Stats Cards -->
      <div class="stats-grid">
        <div class="stat-card">
          <h3>Active Students</h3>
          <p class="stat-number">{{ dashboard.activeSessions }}</p>
        </div>

        <div class="stat-card">
          <h3>Today's Check-Ins</h3>
          <p class="stat-number">{{ dashboard.todayCheckIns }}</p>
        </div>

        <div class="stat-card">
          <h3>Today's Check-Outs</h3>
          <p class="stat-number">{{ dashboard.todayCheckOuts }}</p>
        </div>
      </div>

      <!-- Location Breakdown -->
      <div class="location-breakdown">
        <h2>Students by Location</h2>
        <div
          v-for="stat in dashboard.locationStats"
          :key="stat.locationType"
          class="location-item"
        >
          <span>{{ stat.locationType }}</span>
          <span class="count">{{ stat.count }}</span>
        </div>
      </div>

      <!-- Real-time indicator -->
      <div class="realtime-indicator">
        <span class="pulse"></span>
        <span>Live Updates</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { attendanceApi } from '../services/attendance-api.service';
import { attendanceWS } from '../services/attendance-websocket.service';
import type { DashboardData } from '../types/attendance.types';

const dashboard = ref<DashboardData | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);

const schoolId = 'your-school-id'; // From Vuex/Pinia store
const token = localStorage.getItem('authToken')!;

onMounted(async () => {
  try {
    // Fetch initial data
    dashboard.value = await attendanceApi.getDashboardData(schoolId);
    loading.value = false;

    // Connect to WebSocket
    await attendanceWS.connect(schoolId, token);

    // Subscribe to school events
    attendanceWS.subscribeToSchool(schoolId, (data) => {
      dashboard.value = data;
    });

    // Listen for check-in events
    attendanceWS.onCheckIn((event) => {
      if (dashboard.value) {
        dashboard.value.todayCheckIns++;
        dashboard.value.activeSessions++;
      }
    });

    // Listen for check-out events
    attendanceWS.onCheckOut((event) => {
      if (dashboard.value) {
        dashboard.value.todayCheckOuts++;
        dashboard.value.activeSessions--;
      }
    });

    // Listen for location stats updates
    attendanceWS.onLocationStatsUpdate((event) => {
      if (dashboard.value) {
        dashboard.value.locationStats = event.locationStats;
      }
    });
  } catch (err: any) {
    error.value = err.message;
    loading.value = false;
  }
});

onUnmounted(() => {
  attendanceWS.disconnect();
});
</script>

<style scoped>
.admin-dashboard {
  padding: 20px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 20px;
  margin: 20px 0;
}

.stat-card {
  background: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.stat-number {
  font-size: 2.5rem;
  font-weight: bold;
  margin: 10px 0;
  color: #2196f3;
}

.location-breakdown {
  margin-top: 30px;
  background: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.location-item {
  display: flex;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid #eee;
}

.count {
  font-weight: bold;
  color: #2196f3;
}

.realtime-indicator {
  position: fixed;
  top: 20px;
  right: 20px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 20px;
  background: #4caf50;
  color: white;
  border-radius: 20px;
  font-size: 14px;
}

.pulse {
  width: 10px;
  height: 10px;
  background: white;
  border-radius: 50%;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}
</style>
```

---

## 📱 React Native Examples

### **Example: Mobile Check-In Screen with NFC**

```typescript
// screens/CheckInScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Button,
  Alert,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import NfcManager, { NfcTech } from 'react-native-nfc-manager';
import { attendanceApi } from '../services/attendance-api.service';
import { CheckInDto, RecordingMethod } from '../types/attendance.types';

export const CheckInScreen: React.FC = () => {
  const [scanning, setScanning] = useState(false);
  const [nfcSupported, setNfcSupported] = useState(false);

  useEffect(() => {
    const checkNfc = async () => {
      const supported = await NfcManager.isSupported();
      setNfcSupported(supported);

      if (supported) {
        await NfcManager.start();
      }
    };

    checkNfc();

    return () => {
      NfcManager.cancelTechnologyRequest();
    };
  }, []);

  const scanNfcCard = async () => {
    if (!nfcSupported) {
      Alert.alert('Error', 'NFC is not supported on this device');
      return;
    }

    setScanning(true);

    try {
      // Request NFC technology
      await NfcManager.requestTechnology(NfcTech.Ndef);

      // Read NFC tag
      const tag = await NfcManager.getTag();
      console.log('NFC tag detected:', tag);

      // Extract student ID from tag
      const studentId = tag?.id || ''; // Adjust based on your NFC structure

      if (studentId) {
        await performCheckIn(studentId);
      } else {
        Alert.alert('Error', 'Could not read student ID from card');
      }
    } catch (error) {
      console.error('NFC error:', error);
      Alert.alert('Error', 'Failed to scan NFC card. Please try again.');
    } finally {
      setScanning(false);
      NfcManager.cancelTechnologyRequest();
    }
  };

  const performCheckIn = async (studentId: string) => {
    try {
      const dto: CheckInDto = {
        studentId,
        schoolId: 'your-school-id', // From AsyncStorage or context
        locationType: 'SchoolGate',
        method: RecordingMethod.NFC,
      };

      const result = await attendanceApi.checkIn(dto);

      Alert.alert(
        'Success ✅',
        `Check-in successful!\nSession: ${result.sessionId.substring(0, 8)}...`,
        [{ text: 'OK' }]
      );
    } catch (error: any) {
      Alert.alert(
        'Error ❌',
        error.response?.data?.message || 'Check-in failed. Please try again.'
      );
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Student Check-In</Text>

      {!nfcSupported ? (
        <Text style={styles.error}>NFC is not supported on this device</Text>
      ) : (
        <>
          <Text style={styles.instructions}>
            Tap an NFC card on the back of your device to check in
          </Text>

          {scanning ? (
            <View style={styles.scanningContainer}>
              <ActivityIndicator size="large" color="#2196f3" />
              <Text style={styles.scanningText}>Scanning for NFC card...</Text>
            </View>
          ) : (
            <Button title="Scan NFC Card" onPress={scanNfcCard} />
          )}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  instructions: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 30,
    color: '#666',
  },
  scanningContainer: {
    alignItems: 'center',
    marginTop: 30,
  },
  scanningText: {
    marginTop: 10,
    fontSize: 16,
    color: '#2196f3',
  },
  error: {
    color: 'red',
    fontSize: 16,
  },
});
```

---

## 🗄️ State Management

### **Redux Toolkit Example**

```typescript
// store/attendanceSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { attendanceApi } from '../services/attendance-api.service';
import { DashboardData, AttendanceRecord } from '../types/attendance.types';

interface AttendanceState {
  dashboard: DashboardData | null;
  activeSessions: AttendanceRecord[];
  loading: boolean;
  error: string | null;
}

const initialState: AttendanceState = {
  dashboard: null,
  activeSessions: [],
  loading: false,
  error: null,
};

// Async thunks
export const fetchDashboard = createAsyncThunk(
  'attendance/fetchDashboard',
  async (schoolId: string) => {
    const response = await attendanceApi.getDashboardData(schoolId);
    return response;
  }
);

export const fetchActiveSessions = createAsyncThunk(
  'attendance/fetchActiveSessions',
  async (schoolId: string) => {
    const response = await attendanceApi.getActiveSessions(schoolId);
    return response;
  }
);

export const performCheckIn = createAsyncThunk(
  'attendance/checkIn',
  async (dto: CheckInDto) => {
    const response = await attendanceApi.checkIn(dto);
    return response;
  }
);

// Slice
const attendanceSlice = createSlice({
  name: 'attendance',
  initialState,
  reducers: {
    // WebSocket event handlers
    studentCheckedIn: (state, action: PayloadAction<AttendanceRecord>) => {
      if (state.dashboard) {
        state.dashboard.todayCheckIns++;
        state.dashboard.activeSessions++;
      }
      state.activeSessions.push(action.payload);
    },

    studentCheckedOut: (state, action: PayloadAction<{ sessionId: string }>) => {
      if (state.dashboard) {
        state.dashboard.todayCheckOuts++;
        state.dashboard.activeSessions--;
      }
      state.activeSessions = state.activeSessions.filter(
        (session) => session.sessionId !== action.payload.sessionId
      );
    },

    updateLocationStats: (state, action: PayloadAction<LocationStat[]>) => {
      if (state.dashboard) {
        state.dashboard.locationStats = action.payload;
      }
    },

    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // Fetch Dashboard
    builder.addCase(fetchDashboard.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchDashboard.fulfilled, (state, action) => {
      state.loading = false;
      state.dashboard = action.payload;
    });
    builder.addCase(fetchDashboard.rejected, (state, action) => {
      state.loading = false;
      state.error = action.error.message || 'Failed to fetch dashboard';
    });

    // Fetch Active Sessions
    builder.addCase(fetchActiveSessions.pending, (state) => {
      state.loading = true;
    });
    builder.addCase(fetchActiveSessions.fulfilled, (state, action) => {
      state.loading = false;
      state.activeSessions = action.payload;
    });
    builder.addCase(fetchActiveSessions.rejected, (state, action) => {
      state.loading = false;
      state.error = action.error.message || 'Failed to fetch active sessions';
    });

    // Check-In
    builder.addCase(performCheckIn.pending, (state) => {
      state.loading = true;
    });
    builder.addCase(performCheckIn.fulfilled, (state, action) => {
      state.loading = false;
      // Add to active sessions
      state.activeSessions.push(action.payload);
      // Update dashboard
      if (state.dashboard) {
        state.dashboard.todayCheckIns++;
        state.dashboard.activeSessions++;
      }
    });
    builder.addCase(performCheckIn.rejected, (state, action) => {
      state.loading = false;
      state.error = action.error.message || 'Check-in failed';
    });
  },
});

export const {
  studentCheckedIn,
  studentCheckedOut,
  updateLocationStats,
  clearError,
} = attendanceSlice.actions;

export default attendanceSlice.reducer;
```

### **Usage in Component**

```typescript
// components/DashboardWithRedux.tsx
import React, { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  fetchDashboard,
  studentCheckedIn,
  studentCheckedOut,
  updateLocationStats,
} from '../store/attendanceSlice';
import { attendanceWS } from '../services/attendance-websocket.service';

export const DashboardWithRedux: React.FC = () => {
  const dispatch = useAppDispatch();
  const { dashboard, loading, error } = useAppSelector(
    (state) => state.attendance
  );

  const schoolId = 'your-school-id';
  const token = localStorage.getItem('authToken')!;

  useEffect(() => {
    // Fetch initial data
    dispatch(fetchDashboard(schoolId));

    // Connect to WebSocket
    const connectWS = async () => {
      await attendanceWS.connect(schoolId, token);

      attendanceWS.subscribeToSchool(schoolId, (data) => {
        // WebSocket provides fresh data
        dispatch(fetchDashboard(schoolId));
      });

      attendanceWS.onCheckIn((event) => {
        dispatch(studentCheckedIn(event.attendance as any));
      });

      attendanceWS.onCheckOut((event) => {
        dispatch(
          studentCheckedOut({ sessionId: event.attendance.sessionId })
        );
      });

      attendanceWS.onLocationStatsUpdate((event) => {
        dispatch(updateLocationStats(event.locationStats));
      });
    };

    connectWS();

    return () => {
      attendanceWS.disconnect();
    };
  }, [dispatch, schoolId, token]);

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;
  if (!dashboard) return <div>No data</div>;

  return (
    <div>
      <h1>Dashboard</h1>
      <p>Active: {dashboard.activeSessions}</p>
      <p>Check-ins: {dashboard.todayCheckIns}</p>
      <p>Check-outs: {dashboard.todayCheckOuts}</p>
    </div>
  );
};
```

---

## ⚠️ Error Handling

### **Error Handling Best Practices**

```typescript
// utils/error-handler.ts
import { AxiosError } from 'axios';

export interface ApiError {
  message: string;
  statusCode: number;
  error: string;
}

export function handleApiError(error: unknown): string {
  if (error instanceof AxiosError) {
    const apiError = error.response?.data as ApiError;

    // Handle specific error codes
    switch (apiError?.statusCode) {
      case 400:
        return `Invalid request: ${apiError.message}`;
      case 401:
        return 'Unauthorized. Please log in again.';
      case 403:
        return 'You do not have permission to perform this action.';
      case 404:
        return 'The requested resource was not found.';
      case 409:
        return `Conflict: ${apiError.message}`;
      case 500:
        return 'Server error. Please try again later.';
      default:
        return apiError?.message || 'An unexpected error occurred.';
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'An unknown error occurred.';
}

// Usage in component
try {
  await attendanceApi.checkIn(dto);
} catch (error) {
  const errorMessage = handleApiError(error);
  setError(errorMessage);
}
```

---

## ✅ Best Practices

### **1. Authentication**

```typescript
// Always include auth token in requests
axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

// Refresh token on 401
axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Refresh token logic
      const newToken = await refreshAuthToken();
      // Retry original request
      error.config.headers.Authorization = `Bearer ${newToken}`;
      return axios.request(error.config);
    }
    return Promise.reject(error);
  }
);
```

### **2. WebSocket Reconnection**

```typescript
// Handle reconnection automatically
socket.on('disconnect', (reason) => {
  if (reason === 'io server disconnect') {
    // Server disconnected, reconnect manually
    socket.connect();
  }
  // else: socket will auto-reconnect
});
```

### **3. Performance Optimization**

```typescript
// Debounce WebSocket updates
import { debounce } from 'lodash';

const updateDashboard = debounce((data: DashboardData) => {
  setDashboard(data);
}, 500); // Update max once per 500ms

attendanceWS.onLocationStatsUpdate((event) => {
  updateDashboard({
    ...dashboard,
    locationStats: event.locationStats,
  });
});
```

### **4. Memory Leaks Prevention**

```typescript
// Always cleanup on unmount
useEffect(() => {
  let mounted = true;

  const initialize = async () => {
    // ... initialization
  };

  initialize();

  return () => {
    mounted = false; // Prevent state updates after unmount
    attendanceWS.disconnect();
    // Remove all event listeners
    attendanceWS.off('student:checked-in');
    attendanceWS.off('student:checked-out');
  };
}, []);
```

### **5. Loading States**

```typescript
// Show proper loading states
const [loadingStates, setLoadingStates] = useState({
  dashboard: true,
  checkIn: false,
  checkOut: false,
});

// Use specific loading states for better UX
{
  loadingStates.dashboard ? (
    <Skeleton />
  ) : (
    <Dashboard data={dashboard} />
  );
}
```

---

## 📞 Support

### **Need Help?**

1. Check this integration guide
2. Review `ENTERPRISE_GRADE_SUMMARY.md` for API details
3. Check `QUICK_REFERENCE.md` for common use cases
4. Contact backend team for API issues

### **Common Issues**

- **CORS Error**: Configure backend CORS settings
- **401 Unauthorized**: Check JWT token validity
- **WebSocket Connection Failed**: Ensure WS URL is correct
- **Real-time not working**: Check WebSocket connection status

---

**Version**: 2.0 (with WebSocket)
**Last Updated**: 2026-01-06
**Status**: ✅ Complete & Production Ready

**Happy Coding! 🚀**
