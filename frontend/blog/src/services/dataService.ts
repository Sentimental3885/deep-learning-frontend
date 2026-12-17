import { studentBridge, studentServices } from './student';
import * as adminApi from '../api/admin';
import * as articlesApi from '../api/articles';
import * as authApi from '../api/auth';
import * as categoriesApi from '../api/categories';
import * as commentsApi from '../api/comments';
import * as pingApi from '../api/ping';
import * as settingsApi from '../api/settings';
import * as usersApi from '../api/users';

const original = {
  ...adminApi,
  ...authApi,
  ...articlesApi,
  ...categoriesApi,
  ...pingApi,
  ...settingsApi,
  ...usersApi,
  ...commentsApi,
};

export const studentMode = !!studentBridge;
export const dataService = studentBridge ? studentServices(studentBridge, original) : original;
