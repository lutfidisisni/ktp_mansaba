
const { Class, Student, sequelize } = require('../models'); // Added sequelize instance
const { Op, fn, col } = require('sequelize');

// @desc    Get all classes
// @route   GET /api/v1/classes
// @access  Private (Admin)
const getAllClasses = async (req, res, next) => {
  try {
    const classes = await Class.findAll({ 
      order: [['nama', 'ASC']],
      include: [{
        model: Student,
        as: 'students',
        attributes: [] 
      }],
      attributes: {
        include: [
          [fn("COUNT", col("students.id")), "studentCount"]
        ]
      },
      group: ['Class.id'] 
    });
    res.status(200).json(classes);
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new class
// @route   POST /api/v1/classes
// @access  Private (Admin)
const createClass = async (req, res, next) => {
  const { nama } = req.body;
  if (!nama || nama.trim() === '') {
    return res.status(400).json({ message: 'Nama kelas tidak boleh kosong' });
  }
  const trimmedNama = nama.trim();
  try {
    const existingClass = await Class.findOne({ 
      where: sequelize.where(fn('LOWER', col('nama')), fn('LOWER', trimmedNama))
    });
    if (existingClass) {
        return res.status(409).json({ message: `Nama kelas "${trimmedNama}" sudah ada.` });
    }
    const newClass = await Class.create({ nama: trimmedNama });
    // Fetch the new class again to include studentCount if needed, or adjust response
    const createdClassWithCount = await Class.findByPk(newClass.id, {
      include: [{ model: Student, as: 'students', attributes: [] }],
      attributes: { include: [[fn("COUNT", col("students.id")), "studentCount"]] },
      group: ['Class.id']
    });
    res.status(201).json(createdClassWithCount || newClass); // Fallback to newClass if count query fails
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') { // Should be caught by the manual check above now
      return res.status(409).json({ message: 'Nama kelas sudah ada (error constraint).', errors: error.errors });
    }
    next(error);
  }
};

// @desc    Get a single class by ID
// @route   GET /api/v1/classes/:id
// @access  Private (Admin)
const getClassById = async (req, res, next) => {
  try {
    const classItem = await Class.findByPk(req.params.id, {
      include: [{ model: Student, as: 'students' }] 
    });
    if (!classItem) {
      return res.status(404).json({ message: 'Kelas tidak ditemukan' });
    }
    res.status(200).json(classItem);
  } catch (error) {
    next(error);
  }
};

// @desc    Update a class
// @route   PUT /api/v1/classes/:id
// @access  Private (Admin)
const updateClass = async (req, res, next) => {
  const { nama } = req.body;
  if (!nama || nama.trim() === '') {
    return res.status(400).json({ message: 'Nama kelas tidak boleh kosong' });
  }
  const trimmedNama = nama.trim();
  try {
    const classItem = await Class.findByPk(req.params.id);
    if (!classItem) {
      return res.status(404).json({ message: 'Kelas tidak ditemukan' });
    }

    const existingClassWithNewName = await Class.findOne({ 
        where: { 
            [Op.and]: [
              sequelize.where(fn('LOWER', col('nama')), fn('LOWER', trimmedNama)),
              { id: { [Op.ne]: req.params.id } } // Not the current class
            ]
        } 
    });
    if (existingClassWithNewName) {
        return res.status(409).json({ message: `Nama kelas "${trimmedNama}" sudah digunakan oleh kelas lain.` });
    }

    classItem.nama = trimmedNama;
    await classItem.save();
    
    // Fetch the updated class again to include studentCount
    const updatedClassWithCount = await Class.findByPk(classItem.id, {
      include: [{ model: Student, as: 'students', attributes: [] }],
      attributes: { include: [[fn("COUNT", col("students.id")), "studentCount"]] },
      group: ['Class.id']
    });
    res.status(200).json(updatedClassWithCount || classItem); // Fallback to classItem
  } catch (error) {
     if (error.name === 'SequelizeUniqueConstraintError') { // Should be caught by manual check
      return res.status(409).json({ message: 'Nama kelas sudah ada (error constraint).', errors: error.errors });
    }
    next(error);
  }
};

// @desc    Delete a class
// @route   DELETE /api/v1/classes/:id
// @access  Private (Admin)
const deleteClass = async (req, res, next) => {
  try {
    const classItem = await Class.findByPk(req.params.id);
    if (!classItem) {
      return res.status(404).json({ message: 'Kelas tidak ditemukan' });
    }

    const studentCount = await Student.count({ where: { kelasId: req.params.id } });
    if (studentCount > 0) {
      return res.status(400).json({ message: `Tidak dapat menghapus kelas karena masih ada ${studentCount} siswa di dalamnya.` });
    }

    await classItem.destroy();
    res.status(200).json({ message: 'Kelas berhasil dihapus' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllClasses,
  createClass,
  getClassById,
  updateClass,
  deleteClass,
};
