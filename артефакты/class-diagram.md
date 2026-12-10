classDiagram
    direction TB

    %% === Базовые сущности ===
    class Direction {
        <<enumeration>>
        UP
        RIGHT
        DOWN
        LEFT
    }

    class CellType {
        <<enumeration>>
        WALL
        EMPTY
        START
        FINISH
    }

    class Color {
        <<enumeration>>
        NONE
        RED
        GREEN
        BLUE
        ANY
    }

    class Cell {
        +int x
        +int y
        +CellType type
        +Color color
        +isWalkable() bool
    }

    class Cursor {
        +int x
        +int y
        +Direction direction
        +moveForward()
        +turnLeft()
        +turnRight()
    }

    %% === Программные конструкции ===
    class Slot {
        +Color condition
        +CommandType command
        +bool isEmpty()
    }

    class Function {
        +String id
        +List~Slot~ slots
        +getSlot(int index) Slot
        +getSlotCount() int
    }

    class Program {
        +Map~String, Function~ functions
        +getFunction(String id) Function
    }

    %% === Интерпретатор ===
    class StackFrame {
        +String functionId
        +int slotIndex
    }

    class InterpreterStatus {
        <<enumeration>>
        RUNNING
        PAUSED
        SUCCESS
        ERROR
        FINISHED_NO_GOAL
    }

    class Interpreter {
        -Program program
        -Cursor cursor
        -List~StackFrame~ callStack
        -int stepCounter
        -int maxSteps = 500
        -int maxStackDepth = 100
        -InterpreterStatus status
        +executeNextTick() InterpreterStatus
        +start()
        +pause()
        +step()
        +reset()
        -checkLimits() bool
        -executeCommand(CommandType cmd)
    }

    %% === Управление и представление ===
    class GameController {
        -Interpreter interpreter
        -Labyrinth level
        +onStartClicked()
        +onStepClicked()
        +onResetClicked()
        +onSpeedChanged(int speed)
        +onSlotEdited(int funcId, int slotIndex, Slot slot)
    }

    class Labyrinth {
        +int width
        +int height
        +Cell[][] grid
        +Cursor startCursor
        +generate()
        +isFinishReached(Cursor) bool
    }

    class ViewRenderer {
        +renderFrame(Labyrinth, Cursor, List~StackFrame~)
        +highlightSlot(String funcId, int slotIndex, Color color)
        +showErrorMessage(String msg)
        +shakeCursor()
    }

    %% === Связи ===
    Program "1" *-- "*" Function : содержит
    Function "1" *-- "*" Slot : содержит
    Labyrinth "1" *-- "*" Cell : содержит
    Labyrinth "1" --> "1" Cursor : стартовая позиция
    
    Interpreter "1" --> "1" Program : выполняет
    Interpreter "1" --> "1" Labyrinth : анализирует
    Interpreter "1" *-- "*" StackFrame : стек вызовов
    
    GameController "1" --> "1" Interpreter : управляет
    GameController "1" --> "1" Labyrinth : загружает
    GameController "1" --> "1" ViewRenderer : обновляет
    
    Slot --> Color : condition
    Slot --> CommandType : command
    Cell --> CellType : type
    Cell --> Color : color
    Cursor --> Direction : direction