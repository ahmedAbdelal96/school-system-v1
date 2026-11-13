import { LibraryQueryService } from './library-query.service';

describe('LibraryQueryService', () => {
  let service: LibraryQueryService;
  let cacheManager: any;
  let bookRepository: any;
  let borrowRepository: any;
  let validationService: any;
  let logger: any;

  beforeEach(() => {
    cacheManager = {
      get: jest.fn().mockResolvedValue(undefined),
      set: jest.fn().mockResolvedValue(undefined),
    };

    bookRepository = {
      findByIdWithDetails: jest.fn().mockResolvedValue({
        id: 'book-1',
        schoolId: 'school-a',
        title: 'Book',
        author: 'Author',
        isbn: 'isbn',
        available: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      findByIdAndSchool: jest.fn().mockResolvedValue({
        id: 'book-1',
        schoolId: 'school-a',
        title: 'Book',
        author: 'Author',
        isbn: 'isbn',
        available: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    };

    borrowRepository = {
      findStudentActiveBorrowings: jest.fn().mockResolvedValue([]),
    };

    validationService = {
      finePerDay: 5,
    };

    logger = {
      setContext: jest.fn(),
      debug: jest.fn(),
    };

    service = new LibraryQueryService(
      cacheManager,
      bookRepository,
      borrowRepository,
      validationService,
      logger,
    );
  });

  it('uses school-aware cache keys for single book lookups', async () => {
    await service.findBookById('book-1', 'school-a', true);

    expect(cacheManager.set).toHaveBeenCalledWith(
      'library:book:school-a:book-1:true',
      expect.any(Object),
      expect.any(Number),
    );
  });

  it('uses school-aware cache keys for student borrowing lookups', async () => {
    await service.getStudentBorrowings('student-1', 'school-a');

    expect(cacheManager.set).toHaveBeenCalledWith(
      'library:student-borrows:school-a:student-1',
      expect.any(Array),
      expect.any(Number),
    );
  });
});
