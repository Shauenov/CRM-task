
import { Test, TestingModule } from '@nestjs/testing';
import { TasksService } from './tasks.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task } from './entities/task.entity';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { User } from '../users/entities/user.entity';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

describe('TasksService', () => {
  let service: TasksService;
  let taskRepository: Repository<Task>;

  const mockTaskRepository = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findAndCount: jest.fn(),
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    preload: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        {
          provide: getRepositoryToken(Task),
          useValue: mockTaskRepository,
        },
      ],
    }).compile();

    service = module.get<TasksService>(TasksService);
    taskRepository = module.get<Repository<Task>>(getRepositoryToken(Task));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create and return a new task', async () => {
      const user = { id: 'user-id', username: 'testuser', email: 'test@example.com', password: 'hashedpassword', role: 'user' } as User;
      const createTaskDto: CreateTaskDto = { description: 'New Task Description' };
      const task = { id: 'task-id', description: 'New Task Description', user, createdAt: new Date(), updatedAt: new Date() } as Task;

      mockTaskRepository.create.mockReturnValue(task);
      mockTaskRepository.save.mockResolvedValue(task);

      expect(await service.create(createTaskDto, user)).toEqual(task);
      expect(mockTaskRepository.create).toHaveBeenCalledWith({ ...createTaskDto, user });
      expect(mockTaskRepository.save).toHaveBeenCalledWith(task);
    });
  });

  describe('findAll', () => {
    it('should return paginated tasks sorted by createdAt DESC', async () => {
      const tasks = [{ id: '1', createdAt: new Date() }, { id: '2', createdAt: new Date() }] as Task[];
      const total = 2;
      mockTaskRepository.findAndCount.mockResolvedValue([tasks, total]);

      const filterDto = { page: 1, limit: 10 };
      const result = await service.findAll(filterDto);

      expect(result.data).toEqual(tasks);
      expect(result.meta.total).toEqual(total);
      expect(mockTaskRepository.findAndCount).toHaveBeenCalledWith({
        where: {},
        order: {
          createdAt: 'DESC',
        },
        take: 10,
        skip: 0,
        relations: ['user'],
      });
    });
  });

  describe('findOne', () => {
    it('should return a task if found', async () => {
      const task = { id: 'task-id' } as Task;
      mockTaskRepository.findOne.mockResolvedValue(task);

      expect(await service.findOne('task-id')).toEqual(task);
      expect(mockTaskRepository.findOne).toHaveBeenCalledWith({ where: { id: 'task-id' }, relations: ['user'] });
    });

    it('should throw NotFoundException if task not found', async () => {
      mockTaskRepository.findOne.mockResolvedValue(undefined);
      await expect(service.findOne('non-existent-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    const user = { id: 'user-id-1', username: 'owner', email: 'owner@example.com', password: 'pw', role: 'user' } as User;
    const anotherUser = { id: 'user-id-2', username: 'other', email: 'other@example.com', password: 'pw', role: 'user' } as User;
    const task = { id: 'task-id', description: 'Old Description', user, createdAt: new Date(), updatedAt: new Date() } as Task;
    const updateTaskDto: UpdateTaskDto = { description: 'Updated Description' };

    it('should update and return the task if user is the owner', async () => {
      mockTaskRepository.findOne.mockResolvedValue(task);
      mockTaskRepository.save.mockResolvedValue({ ...task, ...updateTaskDto });

      expect(await service.update('task-id', updateTaskDto, user)).toEqual({ ...task, ...updateTaskDto });
      expect(mockTaskRepository.findOne).toHaveBeenCalledWith({ where: { id: 'task-id' }, relations: ['user'] });
      expect(mockTaskRepository.save).toHaveBeenCalledWith({ ...task, ...updateTaskDto });
    });

    it('should throw NotFoundException if task not found', async () => {
      mockTaskRepository.findOne.mockResolvedValue(undefined);
      await expect(service.update('non-existent-id', updateTaskDto, user)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if user is not the owner', async () => {
      mockTaskRepository.findOne.mockResolvedValue(task);
      await expect(service.update('task-id', updateTaskDto, anotherUser)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('remove', () => {
    const user = { id: 'user-id-1', username: 'owner', email: 'owner@example.com', password: 'pw', role: 'user' } as User;
    const anotherUser = { id: 'user-id-2', username: 'other', email: 'other@example.com', password: 'pw', role: 'user' } as User;
    const task = { id: 'task-id', description: 'Some Description', user, createdAt: new Date(), updatedAt: new Date() } as Task;

    it('should remove the task if user is the owner', async () => {
      mockTaskRepository.findOne.mockResolvedValue(task);
      mockTaskRepository.delete.mockResolvedValue({ affected: 1 });

      await expect(service.remove('task-id', user)).resolves.toBeUndefined();
      expect(mockTaskRepository.findOne).toHaveBeenCalledWith({ where: { id: 'task-id' }, relations: ['user'] });
      expect(mockTaskRepository.delete).toHaveBeenCalledWith('task-id');
    });

    it('should throw NotFoundException if task not found before deletion', async () => {
      mockTaskRepository.findOne.mockResolvedValue(undefined);
      await expect(service.remove('non-existent-id', user)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if user is not the owner', async () => {
      mockTaskRepository.findOne.mockResolvedValue(task);
      await expect(service.remove('task-id', anotherUser)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException if task not found after ownership check (delete affected 0)', async () => {
      mockTaskRepository.findOne.mockResolvedValue(task);
      mockTaskRepository.delete.mockResolvedValue({ affected: 0 });
      await expect(service.remove('task-id', user)).rejects.toThrow(NotFoundException);
    });
  });
});
