
import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task } from './entities/task.entity';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { User } from '../users/entities/user.entity';
import { GetTasksFilterDto } from './dto/get-tasks-filter.dto';
import { Like } from 'typeorm';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,
  ) {}

  async create(createTaskDto: CreateTaskDto, user: User): Promise<Task> {
    const task = this.taskRepository.create({
      ...createTaskDto,
      user,
    });
    return this.taskRepository.save(task);
  }

  async findAll(filterDto: GetTasksFilterDto): Promise<any> {
    const { page = 1, limit = 10, search } = filterDto;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (search) {
      where.description = Like(`%${search}%`);
    }

    const [result, total] = await this.taskRepository.findAndCount({
      where,
      order: {
        createdAt: 'DESC',
      },
      take: limit,
      skip: skip,
      relations: ['user'],
    });

    const lastPage = Math.ceil(total / limit);

    return {
      data: result,
      meta: {
        total,
        page,
        lastPage,
      },
    };
  }

  async findOne(id: string): Promise<Task> {
    const task = await this.taskRepository.findOne({ where: { id }, relations: ['user'] });
    if (!task) {
      throw new NotFoundException(`Task with ID "${id}" not found`);
    }
    return task;
  }

  async update(id: string, updateTaskDto: UpdateTaskDto, user: User): Promise<Task> {
    const task = await this.findOne(id); // Fetch task with user relation
    if (task.user.id !== user.id) {
      throw new ForbiddenException('You are not allowed to update this task');
    }

    Object.assign(task, updateTaskDto);
    return this.taskRepository.save(task);
  }

  async remove(id: string, user: User): Promise<void> {
    const task = await this.findOne(id); // Fetch task with user relation
    if (task.user.id !== user.id) {
      throw new ForbiddenException('You are not allowed to delete this task');
    }

    const result = await this.taskRepository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`Task with ID "${id}" not found`);
    }
  }
}
