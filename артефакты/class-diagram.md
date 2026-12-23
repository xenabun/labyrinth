@startuml
title Диаграмма классов приложения «Лабиринт»

skinparam classAttributeIconSize 0

class GameApp <<module>> {
    +startRun()
    +tick()
    +resetRun()
}

class Engine <<module>> {
    +begin(runtime, program)
    +step(runtime, program)
}

class Levels <<module>> {
    +campaign
    +generateMaze()
}

class Program {
    +functions: Function[3]
}

class Function {
    +id: F1 | F2 | F3
    +slots: Slot[8]
}

class Slot {
    +condition: Condition
    +command: Command
}

class Level {
    +id
    +name
    +grid: Cell[][]
    +start: Cursor
}

class Runtime {
    +steps
    +status: Status
    +message
}

class Cell {
    +kind: CellKind
    +color: Color
}

class Cursor {
    +r
    +c
    +dir: Direction
}

class StackFrame {
    +fn
    +ip
}

enum Condition {
    ANY
    RED
    GREEN
    BLUE
}

enum Command {
    MOVE
    TURN_LEFT
    TURN_RIGHT
    PAINT_RED
    PAINT_GREEN
    PAINT_BLUE
    CALL_F1
    CALL_F2
    CALL_F3
}

enum CellKind {
    WALL
    PATH
    FINISH
}

enum Color {
    RED
    GREEN
    BLUE
}

enum Direction {
    UP
    RIGHT
    DOWN
    LEFT
}

enum Status {
    IDLE
    RUNNING
    PAUSED
    SUCCESS
    ERROR
    DONE
}

GameApp ..> Engine : запускает выполнение
GameApp ..> Levels : выбирает уровень
GameApp --> Program : редактирует
GameApp --> Runtime : отображает состояние
Levels ..> Level : создает
Engine ..> Program : читает команды
Engine ..> Level : создает Runtime
Engine ..> Runtime : выполняет шаг

Program "1" *-- "3" Function
Function "1" *-- "8" Slot
Slot --> Condition
Slot --> Command
Level "1" *-- "1..*" Cell : сетка
Level "1" *-- "1" Cursor : старт
Runtime "1" *-- "1..*" Cell : копия сетки
Runtime "1" *-- "1" Cursor : курсор
Runtime "1" *-- "0..*" StackFrame : стек вызовов
Cell --> CellKind
Cell --> Color
Cursor --> Direction

note bottom
    GameApp, Engine и Levels — модули приложения.
    Остальные блоки показывают структуру игровых данных.
end note
@enduml
