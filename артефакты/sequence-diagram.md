sequenceDiagram
    actor User as Пользователь
    participant UI as GameController / UI
    participant Interp as Interpreter
    participant Prog as Program (F1..Fn)
    participant Maze as Labyrinth
    participant Render as ViewRenderer

    User->>UI: Нажать «Старт»
    UI->>Interp: start()
    Interp->>Interp: callStack = [StackFrame("F1", 0)]
    Interp->>Interp: stepCounter = 0
    Interp->>Interp: status = RUNNING
    
    loop Пока status == RUNNING (по тикам)
        UI->>Interp: executeNextTick()
        
        alt callStack пуст
            Interp-->>UI: FINISHED_NO_GOAL
            UI->>Render: renderFrame()
        else Лимиты превышены (maxSteps / maxStackDepth)
            Interp-->>UI: ERROR ("Лимит операций")
            UI->>Render: showErrorMessage()
            UI->>Render: highlightSlot(red)
        else Выполнение слота
            Interp->>Interp: currentFrame = callStack.top()
            Interp->>Prog: getSlot(currentFrame.functionId, slotIndex)
            Prog-->>Interp: Slot(condition, command)
            Interp->>Interp: slotIndex += 1
            
            opt Конец функции
                Interp->>Interp: markFrameForPop = true
            end

            alt Слот пустой
                opt markFrameForPop
                    Interp->>Interp: callStack.pop()
                end
                Note over Interp: Переход к следующему тику (без задержки)
            else Условие не выполнено
                opt markFrameForPop
                    Interp->>Interp: callStack.pop()
                end
                Note over Interp: Пропуск команды (1 микро-тик)
            else Условие выполнено
                Interp->>Interp: stepCounter += 1
                opt markFrameForPop
                    Interp->>Interp: callStack.pop()
                end

                alt MOVE_FORWARD
                    Interp->>Maze: Проверить клетку (x', y')
                    alt Стена или граница
                        Interp-->>UI: ERROR ("Путь заблокирован")
                        UI->>Render: shakeCursor()
                        UI->>Render: highlightSlot(red)
                    else Успешный шаг
                        Interp->>Maze: Переместить Cursor
                        opt Клетка == FINISH
                            Interp-->>UI: SUCCESS
                        end
                    end
                else TURN_LEFT / TURN_RIGHT
                    Interp->>Maze: Обновить direction
                else PAINT_COLOR
                    Interp->>Maze: Изменить color клетки
                else CALL_Fn
                    Interp->>Interp: callStack.push(StackFrame(Fn, 0))
                end
            end
        end
        
        UI->>Render: renderFrame(Labyrinth, Cursor, callStack)
        UI->>User: Отображение анимации (задержка скорости)
    end

    User->>UI: Нажать «Сброс»
    UI->>Interp: reset()
    Interp->>Interp: callStack.clear()
    Interp->>Interp: stepCounter = 0
    Interp->>Interp: status = IDLE
    UI->>Render: renderFrame() (исходное состояние)