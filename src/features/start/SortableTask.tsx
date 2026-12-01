// Drag & Drop-Hülle um eine TaskCard (@dnd-kit/sortable) + gemeinsame Sensor-Einstellungen.
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
import type { Task } from '../../lib/types';
import { TaskCard } from './TaskCard';

/**
 * Maus: Ziehen startet erst nach 5 px Bewegung → normale Klicks bleiben Klicks.
 * Touch: kurz gedrückt halten (220 ms) → sonst würde jedes Scrollen eine Karte ziehen.
 */
export function useTaskSensors() {
  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
  );
}

export function SortableTask({
  task,
  compact,
  showDate,
  disabled,
}: {
  task: Task;
  compact?: boolean;
  showDate?: boolean;
  disabled?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled,
    data: { task },
  });
  return (
    <div
      ref={setNodeRef}
      className={`sortable-task${isDragging ? ' dragging' : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      // role="button" von dnd-kit würde Screenreadern die Karte als Button melden – Karte hat eigene Buttons
      role={undefined}
      tabIndex={undefined}
      {...listeners}
    >
      <TaskCard task={task} compact={compact} showDate={showDate} />
    </div>
  );
}
