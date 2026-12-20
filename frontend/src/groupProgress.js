export function withProgress(tasks, artifacts) {
  const submitted = new Set(artifacts.map(file => file.taskId + ':' + file.uploaderUserId))
  return tasks.map(task => ({
    ...task,
    status: submitted.has(task.id + ':' + task.assigneeUserId) ? 'COMPLETED' : 'PENDING',
  }))
}
