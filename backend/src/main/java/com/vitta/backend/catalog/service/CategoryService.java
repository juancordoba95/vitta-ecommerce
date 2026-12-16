package com.vitta.backend.catalog.service;

import java.util.List;

import com.vitta.backend.catalog.dto.CategoryResponse;
import com.vitta.backend.catalog.repository.CategoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CategoryService {

	private final CategoryRepository categoryRepository;

	/** Public list: only categories with active products, so the store never shows an empty filter. */
	public List<CategoryResponse> findAll() {
		return categoryRepository.findAllWithActiveProductsOrderByNameAsc().stream().map(CategoryResponse::from).toList();
	}

}
