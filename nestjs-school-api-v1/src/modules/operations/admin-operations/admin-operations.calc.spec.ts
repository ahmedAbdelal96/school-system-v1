import {
  allocateCapacity,
  computeAbsenceDeduction,
  isLateArrival,
  stocktakeDiff,
} from './admin-operations.calc';

describe('admin-operations calc', () => {
  it('capacity: fills then waitlists', () => {
    expect(allocateCapacity(2, 0, 3)).toEqual({ registered: 2, waitlisted: 1 });
    expect(allocateCapacity(2, 2, 1)).toEqual({ registered: 0, waitlisted: 1 });
    expect(allocateCapacity(null, 99, 5)).toEqual({ registered: 5, waitlisted: 0 });
  });
  it('absence deduction exact: 9000/30*2 = 600', () => {
    expect(
      computeAbsenceDeduction({
        baseSalary: 9000,
        absentDays: 2,
        workDaysPerMonth: 30,
        absenceRate: 1,
      }).toString(),
    ).toBe('600');
    expect(
      computeAbsenceDeduction({
        baseSalary: 10000,
        absentDays: 1,
        lateDays: 2,
        workDaysPerMonth: 26,
        absenceRate: 1,
        lateRate: '0.25',
      }).toString(),
    ).toBe('576.92');
    expect(
      computeAbsenceDeduction({
        baseSalary: 3000,
        absentDays: 40,
        workDaysPerMonth: 30,
        absenceRate: 1,
      }).toString(),
    ).toBe('3000');
  });
  it('stocktake diff', () => {
    expect(stocktakeDiff(['a', 'b', 'c'], ['a', 'x'])).toEqual({
      counted: 2,
      missing: ['b', 'c'],
      unexpected: ['x'],
    });
  });
  it('late cutoff', () => {
    expect(isLateArrival('07:31', '07:30')).toBe(true);
    expect(isLateArrival('07:30', '07:30')).toBe(false);
  });
});
