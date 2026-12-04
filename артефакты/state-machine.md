@startuml
[*] --> IDLE : Загрузка / генерация уровня

IDLE --> RUNNING : Нажатие «Старт»
IDLE --> PAUSED : Нажатие «Шаг» (Step)

RUNNING --> PAUSED : Нажатие «Пауза»
RUNNING --> SUCCESS : Достигнут Финиш
RUNNING --> ERROR : Удар о стену / Лимит шагов
RUNNING --> IDLE : Нажатие «Сброс» (Reset)

PAUSED --> RUNNING : Нажатие «Продолжить»
PAUSED --> PAUSED : Нажатие «Шаг» (выполнить 1 инструкцию)
PAUSED --> SUCCESS : Достигнут Финиш на текущем шаге
PAUSED --> ERROR : Ошибка на текущем шаге
PAUSED --> IDLE : Нажатие «Сброс» (Reset)

SUCCESS --> IDLE : «Следующий уровень» / «Сброс»
ERROR --> IDLE : «Сброс» / клик по редактору кода
@enduml
