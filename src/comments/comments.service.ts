
import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Comment } from './entities/comment.entity';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { User } from '../users/entities/user.entity';
import { TasksService } from '../tasks/tasks.service';

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(Comment)
    private readonly commentRepository: Repository<Comment>,
    private readonly tasksService: TasksService,
  ) {}

  async create(createCommentDto: CreateCommentDto, user: User): Promise<Comment> {
    const task = await this.tasksService.findOne(createCommentDto.taskId);
    const comment = this.commentRepository.create({
      text: createCommentDto.text,
      task,
      user,
    });
    return this.commentRepository.save(comment);
  }

  async findAllForTask(taskId: string): Promise<Comment[]> {
    return this.commentRepository.find({
      where: { task: { id: taskId } },
      order: {
        createdAt: 'DESC',
      },
      relations: ['user'],
    });
  }

  async findOne(id: string): Promise<Comment> {
    const comment = await this.commentRepository.findOne({ where: { id }, relations: ['user'] });
    if (!comment) {
      throw new NotFoundException(`Comment with ID "${id}" not found`);
    }
    return comment;
  }

  async update(id: string, updateCommentDto: UpdateCommentDto, user: User): Promise<Comment> {
    const comment = await this.findOne(id);
    if (comment.user.id !== user.id) {
      throw new ForbiddenException('You are not allowed to update this comment');
    }
    Object.assign(comment, updateCommentDto);
    return this.commentRepository.save(comment);
  }

  async remove(id: string, user: User): Promise<void> {
    const comment = await this.findOne(id);
    if (comment.user.id !== user.id) {
      throw new ForbiddenException('You are not allowed to delete this comment');
    }
    const result = await this.commentRepository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`Comment with ID "${id}" not found`);
    }
  }
}
