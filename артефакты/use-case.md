@startuml
left to right direction
skinparam packageStyle rectangle

actor "Пользователь (Игрок)" as User

rectangle "Приложение «Лабиринт»" {
  usecase "Выбрать уровень сложности / сгенерировать лабиринт" as UC1
  usecase "Сконструировать программу (функции F1..Fn)" as UC2
  usecase "Добавить / удалить команду в слот" as UC2_1
  usecase "Назначить условие по цвету на слот" as UC2_2
  usecase "Запустить визуализацию прохождения" as UC3
  usecase "Показать сообщение об ошибке" as UC3_1
  usecase "Отобразить результат прохождения" as UC3_2
  usecase "Управлять выполнением (Пауза / Стоп / Сброс)" as UC4
  usecase "Выполнить пошаговую отладку (Step)" as UC5
  usecase "Изменить скорость анимации" as UC6
}

User --> UC1
User --> UC2
User --> UC3
User <-- UC3_1
User <-- UC3_2
User --> UC4
User --> UC5
User --> UC6

UC2 .> UC2_1 : <<include>>
UC2 .> UC2_2 : <<extend>>
UC3 .> UC3_1 : <<include>>
UC3 .> UC3_2 : <<include>>
UC5 .> UC4 : <<extends>>
@enduml
