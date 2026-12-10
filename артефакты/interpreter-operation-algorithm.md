### Алгоритм работы интерпретатора (Псевдокод со стеком вызовов)

#### Структуры данных и инициализация

```text
Структура StackFrame:
  functionId: String   // например, "F1"
  slotIndex: Integer   // индекс текущей проверяемой ячейки (0..N-1)

Инициализация перед запуском:
  callStack = [ StackFrame("F1", 0) ]
  stepCounter = 0
```

#### Основной цикл выполнения: `executeNextTick()`

1. **Проверка завершения программы:**
   * Если `callStack` пуст — вернуть статус `FINISHED_NO_GOAL` *(программа закончилась, финиш не достигнут)*.
2. **Проверка лимитов безопасности:**
   * Если `stepCounter >= maxSteps` **ИЛИ** `len(callStack) > maxStackDepth` — вернуть статус `ERROR` *(«Превышен лимит шагов или глубины стека»)*.
3. **Чтение текущего слота:**
   * Взять верхний кадр: `currentFrame = callStack.top()`
   * Получить слот: `slot = program[currentFrame.functionId][currentFrame.slotIndex]`
   * Сдвинуть указатель кадра на следующий слот: `currentFrame.slotIndex += 1`
4. **Проверка конца функции:**
   * Если `currentFrame.slotIndex >= количество слотов в функции` — установить флаг `markFrameForPop = true` *(функция дошла до конца; если это не хвостовой вызов, снимаем кадр после выполнения слота)*.
5. **Обработка пустого слота:**
   * Если `slot` пустой:
     * Если `markFrameForPop` — выполнить `callStack.pop()`.
     * Перейти сразу к **шагу 1** *(без задержки анимации)*.
6. **Проверка условия по цвету:**
   * Если `slot.condition != "ANY"` **И** `slot.condition != currentCell.color`:
     * Если `markFrameForPop` — выполнить `callStack.pop()`.
     * Перейти сразу к **шагу 1** *(пропуск команды)*.
7. **Подготовка к выполнению:**
   * Увеличить счётчик: `stepCounter += 1`
   * Если `markFrameForPop` — выполнить `callStack.pop()`.
8. **Выполнение действия (`slot.command`):**
   * `MOVE_FORWARD`: проверить клетку впереди. Если стена или граница — вернуть `ERROR`. Иначе переместить курсор; если новая клетка `== FINISH` — вернуть `SUCCESS`.
   * `TURN_LEFT` / `TURN_RIGHT`: обновить `direction` курсора.
   * `PAINT_<COLOR>`: обновить `currentCell.color`.
   * `CALL_<Fn>`: добавить в стек новый кадр `callStack.push(StackFrame(Fn, 0))`.
9. **Визуализация:**
   * Отрисовать кадр анимации и ждать таймер скорости *(или команду `Step` в режиме `PAUSED`)*.
